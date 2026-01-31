
import { Town, Group, Loan, Borrower, Payment, AuditLog, LoanStatus, EmiStatus, TenureType, PaymentAllocation, PaymentModeSplit, LoanType } from '../types';
import { v4 as uuidv4 } from 'uuid';
import { format } from 'date-fns';

const STORAGE_KEY = 'fintrack_v3_core_storage';
const AUTH_KEY = 'fintrack_admin_auth';

interface AppDataV3 {
  towns: Town[];
  groups: Group[];
  loans: Loan[];
  borrowers: Borrower[];
  payments: Payment[];
  allocations: PaymentAllocation[];
  auditLogs: AuditLog[];
}

const initialData: AppDataV3 = {
  towns: [],
  groups: [],
  loans: [],
  borrowers: [],
  payments: [],
  allocations: [],
  auditLogs: []
};

export const dataStore = {
  get: (): AppDataV3 => {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : initialData;
  },
  
  save: (data: AppDataV3) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },

  isAuthenticated: (): boolean => {
    return localStorage.getItem(AUTH_KEY) === 'true';
  },

  login: (username: string, password: string): boolean => {
    if (username === 'Admin' && password === 'admin@123') {
      localStorage.setItem(AUTH_KEY, 'true');
      dataStore.log('SYSTEM', 'LOGIN_SUCCESS', 'Administrator successfully logged into the system');
      return true;
    }
    dataStore.log('SYSTEM', 'LOGIN_FAILURE', `Failed login attempt for username: ${username}`);
    return false;
  },

  logout: () => {
    dataStore.log('SYSTEM', 'LOGOUT', 'Administrator logged out of the session');
    localStorage.removeItem(AUTH_KEY);
  },

  log: (entityId: string, action: string, details: string) => {
    const data = dataStore.get();
    data.auditLogs.push({
      id: uuidv4(),
      entity_id: entityId,
      action,
      timestamp: new Date().toISOString(),
      details
    });
    dataStore.save(data);
  },

  recalculateLoan: (data: AppDataV3, loanId: string) => {
    const loan = data.loans.find(l => l.loan_id === loanId);
    if (!loan) return;

    loan.schedule.forEach(emi => {
      emi.paid_principal = 0;
      emi.paid_interest = 0;
      emi.balance_amount = emi.emi_amount;
      emi.status = EmiStatus.PENDING;
      emi.last_updated_at = loan.created_date;
    });

    const emiIds = new Set(loan.schedule.map(e => e.emi_id));
    data.allocations = data.allocations.filter(a => !emiIds.has(a.emi_id));

    const validPayments = data.payments
      .filter(p => p.loan_id === loanId && !p.is_deleted)
      .sort((a, b) => new Date(a.payment_date).getTime() - new Date(b.payment_date).getTime());

    validPayments.forEach(payment => {
      let remaining = payment.amount_paid;
      const sortedSchedule = [...loan.schedule].sort((a, b) => a.emi_number - b.emi_number);

      for (const emi of sortedSchedule) {
        if (remaining <= 0) break;
        if (emi.status === EmiStatus.PAID) continue;

        const emiRemainingInterest = Number((emi.interest_component - emi.paid_interest).toFixed(2));
        const emiRemainingPrincipal = Number((emi.principal_component - emi.paid_principal).toFixed(2));

        let interestAllocated = 0;
        let principalAllocated = 0;

        if (remaining > 0 && emiRemainingInterest > 0) {
          interestAllocated = Math.min(remaining, emiRemainingInterest);
          emi.paid_interest = Number((emi.paid_interest + interestAllocated).toFixed(2));
          remaining = Number((remaining - interestAllocated).toFixed(2));
        }

        if (remaining > 0 && emiRemainingPrincipal > 0) {
          principalAllocated = Math.min(remaining, emiRemainingPrincipal);
          emi.paid_principal = Number((emi.paid_principal + principalAllocated).toFixed(2));
          remaining = Number((remaining - principalAllocated).toFixed(2));
        }

        emi.balance_amount = Number((emi.emi_amount - (emi.paid_principal + emi.paid_interest)).toFixed(2));
        emi.status = emi.balance_amount <= 0.01 ? EmiStatus.PAID : EmiStatus.PARTIAL;
        emi.last_updated_at = payment.created_at;

        data.allocations.push({
          allocation_id: uuidv4(),
          payment_id: payment.payment_id,
          emi_id: emi.emi_id,
          principal_allocated: principalAllocated,
          interest_allocated: interestAllocated
        });
      }
    });

    const allPaid = loan.schedule.every(e => e.status === EmiStatus.PAID);
    if (allPaid && loan.loan_status !== LoanStatus.DELETED) {
      loan.loan_status = LoanStatus.CLOSED;
    } else if (loan.loan_status !== LoanStatus.DELETED) {
      loan.loan_status = LoanStatus.ACTIVE;
    }
  },

  addPayment: (payload: {
    loan_id: string;
    payment_date: string;
    amount_paid: number;
    payment_type: 'REGULAR' | 'BULK' | 'CATCHUP';
    mode_splits: PaymentModeSplit[];
    collected_by: string;
    notes?: string;
  }) => {
    const data = dataStore.get();
    const loan = data.loans.find(l => l.loan_id === payload.loan_id);
    if (!loan) throw new Error("Loan context not found.");

    // Validation: Outstanding Check
    const totalPayable = loan.lending_amount + loan.interest_amount;
    const totalPaid = data.payments
      .filter(p => p.loan_id === payload.loan_id && !p.is_deleted)
      .reduce((sum, p) => sum + p.amount_paid, 0);
    const outstanding = Number((totalPayable - totalPaid).toFixed(2));

    if (payload.amount_paid > outstanding + 0.01) {
      throw new Error(`Overpayment Violation: Maximum allowable payment is ₹${outstanding.toLocaleString()}`);
    }

    const payment_id = uuidv4();
    const newPayment: Payment = {
      ...payload,
      payment_id,
      is_deleted: false,
      created_at: new Date().toISOString()
    };
    data.payments.push(newPayment);
    dataStore.recalculateLoan(data, payload.loan_id);
    dataStore.save(data);
    dataStore.log(payload.loan_id, 'PAYMENT_ADD', `Payment of ₹${payload.amount_paid} recorded (Mode: ${payload.mode_splits[0].mode}). ${payload.notes ? 'Note: ' + payload.notes : ''}`);
  },

  updatePayment: (paymentId: string, payload: {
    payment_date: string;
    amount_paid: number;
    mode_splits: PaymentModeSplit[];
    notes?: string;
  }) => {
    const data = dataStore.get();
    const payment = data.payments.find(p => p.payment_id === paymentId);
    if (!payment) return;

    const loan = data.loans.find(l => l.loan_id === payment.loan_id);
    if (!loan) return;

    // Validation: Outstanding Check (excluding self)
    const totalPayable = loan.lending_amount + loan.interest_amount;
    const otherPaymentsPaid = data.payments
      .filter(p => p.loan_id === payment.loan_id && !p.is_deleted && p.payment_id !== paymentId)
      .reduce((sum, p) => sum + p.amount_paid, 0);
    const outstanding = Number((totalPayable - otherPaymentsPaid).toFixed(2));

    if (payload.amount_paid > outstanding + 0.01) {
      throw new Error(`Overpayment Violation: Maximum allowable update for this transaction is ₹${outstanding.toLocaleString()}`);
    }

    const oldAmount = payment.amount_paid;
    payment.payment_date = payload.payment_date;
    payment.amount_paid = payload.amount_paid;
    payment.mode_splits = payload.mode_splits;
    payment.notes = payload.notes;
    payment.created_at = new Date().toISOString(); 

    dataStore.recalculateLoan(data, payment.loan_id);
    dataStore.save(data);
    dataStore.log(payment.loan_id, 'PAYMENT_UPDATE', `Payment #${paymentId.slice(0,6)} updated from ₹${oldAmount} to ₹${payload.amount_paid}`);
  },

  addCatchupToLoan: (params: {
    parent_loan_id: string;
    borrower_id: string;
    amount: number;
    emi: number;
    joining_week: number;
  }) => {
    const data = dataStore.get();
    const parent = data.loans.find(l => l.loan_id === params.parent_loan_id);
    if (!parent) throw new Error("Parent loan not found");

    const missedEmis = params.joining_week - 1;
    const upfrontAmount = missedEmis * params.emi;

    const totalInterestAdded = (params.emi * parent.tenure_value) - params.amount;
    parent.lending_amount += params.amount;
    parent.interest_amount += totalInterestAdded;
    parent.emi_amount += params.emi;
    
    if (!parent.distribution_ref) parent.distribution_ref = {};
    parent.distribution_ref[params.borrower_id] = params.amount;

    const extraPrincipalPerEmi = params.amount / parent.tenure_value;
    const extraInterestPerEmi = totalInterestAdded / parent.tenure_value;

    parent.schedule.forEach(emi => {
      emi.emi_amount += params.emi;
      emi.principal_component += Number(extraPrincipalPerEmi.toFixed(2));
      emi.interest_component += Number(extraInterestPerEmi.toFixed(2));
      emi.balance_amount += params.emi;
      if (emi.status === EmiStatus.PAID) {
         emi.status = EmiStatus.PARTIAL;
      }
    });

    const borrower = data.borrowers.find(b => b.borrower_id === params.borrower_id);
    if (borrower && parent.group_id) {
      borrower.group_id = parent.group_id;
    }

    if (upfrontAmount > 0) {
      const payment_id = uuidv4();
      const newPayment: Payment = {
        payment_id,
        loan_id: parent.loan_id,
        payment_date: format(new Date(), 'yyyy-MM-dd'),
        amount_paid: upfrontAmount,
        payment_type: 'CATCHUP',
        mode_splits: [{ mode: 'Cash', amount: upfrontAmount }],
        collected_by: 'System',
        is_deleted: false,
        created_at: new Date().toISOString()
      };
      data.payments.push(newPayment);
    }

    dataStore.recalculateLoan(data, parent.loan_id);
    dataStore.save(data);
    dataStore.log(parent.loan_id, 'CATCHUP_MERGE', `Participant ${borrower?.full_name} merged with ₹${upfrontAmount} upfront`);
  },

  deletePayment: (paymentId: string) => {
    const data = dataStore.get();
    const payment = data.payments.find(p => p.payment_id === paymentId);
    if (payment) {
      payment.is_deleted = true;
      dataStore.recalculateLoan(data, payment.loan_id);
      dataStore.save(data);
      dataStore.log(payment.loan_id, 'PAYMENT_DELETE', `Payment #${paymentId.slice(0,6)} for ₹${payment.amount_paid} removed`);
    }
  },

  addBorrower: (borrower: Omit<Borrower, 'borrower_id' | 'created_date'>) => {
    const data = dataStore.get();
    const newBorrower: Borrower = {
      ...borrower,
      borrower_id: uuidv4(),
      created_date: new Date().toISOString()
    };
    data.borrowers.push(newBorrower);
    dataStore.save(data);
    dataStore.log(newBorrower.borrower_id, 'BORROWER_ADD', `Borrower ${borrower.full_name} registered into pool`);
  },

  updateBorrower: (id: string, updates: Partial<Borrower>) => {
    const data = dataStore.get();
    const index = data.borrowers.findIndex(b => b.borrower_id === id);
    if (index !== -1) {
      const oldName = data.borrowers[index].full_name;
      data.borrowers[index] = { ...data.borrowers[index], ...updates };
      dataStore.save(data);
      dataStore.log(id, 'BORROWER_UPDATE', `Custodian profile updated for ${oldName}`);
    }
  },

  addTown: (name: string) => {
    const data = dataStore.get();
    const town: Town = {
      town_id: uuidv4(),
      town_name: name,
      created_date: new Date().toISOString(),
      status: 'Active'
    };
    data.towns.push(town);
    dataStore.save(data);
    dataStore.log(town.town_id, 'TOWN_ADD', `New region registered: ${name}`);
  },

  addGroup: (group: Omit<Group, 'group_id' | 'created_date' | 'status'>) => {
    const data = dataStore.get();
    const newGroup: Group = {
      ...group,
      group_id: uuidv4(),
      created_date: new Date().toISOString(),
      status: 'Active'
    };
    data.groups.push(newGroup);
    
    const leader = data.borrowers.find(b => b.borrower_id === group.group_leader_id);
    if (leader) leader.group_id = newGroup.group_id;

    dataStore.save(data);
    dataStore.log(newGroup.group_id, 'GROUP_ADD', `Group hub '${group.group_name}' initiated`);
  },

  addLoan: (loan: Loan) => {
    const data = dataStore.get();
    data.loans.push(loan);
    dataStore.save(data);
    dataStore.log(loan.loan_id, 'LOAN_CREATE', `Loan of ₹${loan.lending_amount} (EMI: ₹${loan.emi_amount}) deployed`);
  },

  addMemberToGroup: (groupId: string, borrowerId: string) => {
    const data = dataStore.get();
    const borrower = data.borrowers.find(b => b.borrower_id === borrowerId);
    if (borrower) {
      borrower.group_id = groupId;
      dataStore.save(data);
      dataStore.log(groupId, 'MEMBER_ADD', `Member ${borrower.full_name} assigned to group`);
    }
  },

  removeMemberFromGroup: (groupId: string, borrowerId: string) => {
    const data = dataStore.get();
    const borrower = data.borrowers.find(b => b.borrower_id === borrowerId);
    if (borrower) {
      borrower.group_id = null;
      dataStore.save(data);
      dataStore.log(groupId, 'MEMBER_REMOVE', `Member ${borrower.full_name} detached from group`);
    }
  },

  softDelete: (entityType: 'town' | 'group' | 'loan' | 'borrower', id: string) => {
    const data = dataStore.get();
    const listKey = `${entityType}s` as keyof AppDataV3;
    const list = data[listKey] as any[];
    const idField = entityType === 'town' ? 'town_id' : 
                    entityType === 'group' ? 'group_id' : 
                    entityType === 'loan' ? 'loan_id' : 'borrower_id';
    
    const item = list.find((i: any) => i[idField] === id);
    if (item) {
      if (entityType === 'loan') {
        (item as Loan).loan_status = LoanStatus.DELETED;
        data.payments.forEach(p => {
          if (p.loan_id === id) p.is_deleted = true;
        });
      } else if (entityType === 'borrower') {
        (item as Borrower).status = 'Deleted';
        (item as Borrower).group_id = null;
      } else if (entityType === 'group') {
        (item as Group).status = 'Deleted';
        data.loans.forEach(l => {
          if (l.group_id === id) {
            l.loan_status = LoanStatus.DELETED;
            data.payments.forEach(p => {
              if (p.loan_id === l.loan_id) p.is_deleted = true;
            });
          }
        });
      } else {
        (item as any).status = 'Deleted';
      }
      
      dataStore.save(data);
      dataStore.log(id, `${entityType.toUpperCase()}_DELETE`, `Record marked as deleted in the ${entityType} registry`);
    }
  }
};
