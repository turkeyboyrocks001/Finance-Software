import { describe, it, expect, beforeEach, vi } from 'vitest';
import { dataStore } from '../../services/dataStore';
import { LoanStatus, EmiStatus, TenureType, LoanType } from '../../types';
import type { Loan, EmiScheduleEntry, Borrower, Group, Town, Payment } from '../../types';

// Helper functions to create test data with unique IDs
let idCounter = 0;
const uniqueId = (prefix: string) => `${prefix}-${++idCounter}`;

const createMockEmi = (loanId: string, emiNumber: number, overrides: Partial<EmiScheduleEntry> = {}): EmiScheduleEntry => ({
  emi_id: uniqueId('emi'),
  loan_id: loanId,
  emi_number: emiNumber,
  due_date: '2024-01-08',
  emi_amount: 2750,
  principal_component: 2500,
  interest_component: 250,
  paid_principal: 0,
  paid_interest: 0,
  balance_amount: 2750,
  status: EmiStatus.PENDING,
  last_updated_at: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

const createMockLoan = (loanId: string, overrides: Partial<Loan> = {}): Loan => ({
  loan_id: loanId,
  loan_type: LoanType.GROUP,
  lending_amount: 10000,
  emi_amount: 2750,
  tenure_value: 4,
  tenure_type: TenureType.WEEKLY,
  interest_amount: 1000,
  start_date: '2024-01-01',
  end_date: '2024-01-29',
  emi_count: 4,
  loan_status: LoanStatus.ACTIVE,
  created_date: '2024-01-01T00:00:00.000Z',
  schedule: [
    createMockEmi(loanId, 1, { due_date: '2024-01-08' }),
    createMockEmi(loanId, 2, { due_date: '2024-01-15' }),
    createMockEmi(loanId, 3, { due_date: '2024-01-22' }),
    createMockEmi(loanId, 4, { due_date: '2024-01-29' }),
  ],
  ...overrides,
});

const createMockBorrower = (borrowerId: string, overrides: Partial<Borrower> = {}): Borrower => ({
  borrower_id: borrowerId,
  full_name: 'John Doe',
  parent_name: 'Jane Doe',
  age: 35,
  phone_number: '9876543210',
  aadhaar_number: '123456789012',
  address: '123 Main St',
  town_id: 'town-1',
  group_id: null,
  documents: [],
  status: 'Active',
  created_date: '2024-01-01T00:00:00.000Z',
  ...overrides,
});

const createMockGroup = (groupId: string, overrides: Partial<Group> = {}): Group => ({
  group_id: groupId,
  group_name: 'Test Group',
  town_id: 'town-1',
  group_leader_id: 'borrower-1',
  created_date: '2024-01-01T00:00:00.000Z',
  status: 'Active',
  ...overrides,
});

const createMockTown = (townId: string, overrides: Partial<Town> = {}): Town => ({
  town_id: townId,
  town_name: 'Test Town',
  created_date: '2024-01-01T00:00:00.000Z',
  status: 'Active',
  ...overrides,
});

describe('dataStore', () => {
  beforeEach(() => {
    localStorage.clear();
    idCounter = 0;
  });

  describe('get and save', () => {
    it('should return initial data when storage is empty', () => {
      const data = dataStore.get();
      expect(data).toEqual({
        towns: [],
        groups: [],
        loans: [],
        borrowers: [],
        payments: [],
        allocations: [],
        auditLogs: [],
      });
    });

    it('should save and retrieve data', () => {
      const loan = createMockLoan('loan-save-test');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      const retrieved = dataStore.get();
      expect(retrieved.loans).toHaveLength(1);
      expect(retrieved.loans[0].loan_id).toBe('loan-save-test');
    });
  });

  describe('authentication', () => {
    it('should return false for invalid credentials', () => {
      const result = dataStore.login('wrong', 'password');
      expect(result).toBe(false);
    });

    it('should return true for valid credentials', () => {
      const result = dataStore.login('Admin', 'admin@123');
      expect(result).toBe(true);
    });

    it('should set authenticated state after successful login', () => {
      dataStore.login('Admin', 'admin@123');
      expect(dataStore.isAuthenticated()).toBe(true);
    });

    it('should clear authenticated state after logout', () => {
      dataStore.login('Admin', 'admin@123');
      dataStore.logout();
      expect(dataStore.isAuthenticated()).toBe(false);
    });

    it('should log successful login', () => {
      dataStore.login('Admin', 'admin@123');
      const data = dataStore.get();
      const loginLog = data.auditLogs.find(log => log.action === 'LOGIN_SUCCESS');
      expect(loginLog).toBeDefined();
    });

    it('should log failed login attempt', () => {
      dataStore.login('wrong', 'password');
      const data = dataStore.get();
      const loginLog = data.auditLogs.find(log => log.action === 'LOGIN_FAILURE');
      expect(loginLog).toBeDefined();
    });
  });

  describe('addTown', () => {
    it('should add a new town', () => {
      dataStore.addTown('New Town');
      const data = dataStore.get();
      expect(data.towns).toHaveLength(1);
      expect(data.towns[0].town_name).toBe('New Town');
      expect(data.towns[0].status).toBe('Active');
    });

    it('should create audit log for new town', () => {
      dataStore.addTown('New Town');
      const data = dataStore.get();
      const townLog = data.auditLogs.find(log => log.action === 'TOWN_ADD');
      expect(townLog).toBeDefined();
    });
  });

  describe('addBorrower', () => {
    it('should add a new borrower', () => {
      const borrowerData = {
        full_name: 'Test Borrower',
        parent_name: 'Test Parent',
        age: 30,
        phone_number: '1234567890',
        aadhaar_number: '111122223333',
        address: 'Test Address',
        town_id: 'town-1',
        group_id: null,
        documents: [],
        status: 'Active' as const,
      };

      dataStore.addBorrower(borrowerData);
      const data = dataStore.get();
      expect(data.borrowers).toHaveLength(1);
      expect(data.borrowers[0].full_name).toBe('Test Borrower');
    });
  });

  describe('updateBorrower', () => {
    it('should update an existing borrower', () => {
      // Add a borrower first
      const borrowerData = {
        full_name: 'Original Name',
        parent_name: 'Parent',
        age: 30,
        phone_number: '1234567890',
        aadhaar_number: '111122223333',
        address: 'Address',
        town_id: 'town-1',
        group_id: null,
        documents: [],
        status: 'Active' as const,
      };
      dataStore.addBorrower(borrowerData);

      const data = dataStore.get();
      const borrowerId = data.borrowers[0].borrower_id;

      dataStore.updateBorrower(borrowerId, { full_name: 'Updated Name' });

      const updated = dataStore.get();
      expect(updated.borrowers[0].full_name).toBe('Updated Name');
    });
  });

  describe('addGroup', () => {
    it('should add a new group and assign leader', () => {
      // First add a borrower who will be the leader
      const borrowerData = {
        full_name: 'Group Leader',
        parent_name: 'Parent',
        age: 30,
        phone_number: '1234567890',
        aadhaar_number: '111122223333',
        address: 'Address',
        town_id: 'town-1',
        group_id: null,
        documents: [],
        status: 'Active' as const,
      };
      dataStore.addBorrower(borrowerData);

      const data = dataStore.get();
      const leaderId = data.borrowers[0].borrower_id;

      dataStore.addGroup({
        group_name: 'Test Group',
        town_id: 'town-1',
        group_leader_id: leaderId,
      });

      const updated = dataStore.get();
      expect(updated.groups).toHaveLength(1);
      expect(updated.borrowers[0].group_id).toBe(updated.groups[0].group_id);
    });
  });

  describe('addMemberToGroup and removeMemberFromGroup', () => {
    it('should add member to group', () => {
      const borrowerData = {
        full_name: 'Member',
        parent_name: 'Parent',
        age: 30,
        phone_number: '1234567890',
        aadhaar_number: '111122223333',
        address: 'Address',
        town_id: 'town-1',
        group_id: null,
        documents: [],
        status: 'Active' as const,
      };
      dataStore.addBorrower(borrowerData);

      const data = dataStore.get();
      const borrowerId = data.borrowers[0].borrower_id;

      dataStore.addMemberToGroup('group-1', borrowerId);

      const updated = dataStore.get();
      expect(updated.borrowers[0].group_id).toBe('group-1');
    });

    it('should remove member from group', () => {
      const borrower = createMockBorrower('borrower-remove', { group_id: 'group-1' });
      const data = dataStore.get();
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.removeMemberFromGroup('group-1', 'borrower-remove');

      const updated = dataStore.get();
      const updatedBorrower = updated.borrowers.find(b => b.borrower_id === 'borrower-remove');
      expect(updatedBorrower?.group_id).toBeNull();
    });
  });

  describe('addLoan', () => {
    it('should add a new loan', () => {
      const dataBefore = dataStore.get();
      const initialLoanCount = dataBefore.loans.length;

      const loan = createMockLoan('loan-add-test');
      dataStore.addLoan(loan);

      const data = dataStore.get();
      expect(data.loans).toHaveLength(initialLoanCount + 1);
      const addedLoan = data.loans.find(l => l.loan_id === 'loan-add-test');
      expect(addedLoan).toBeDefined();
    });

    it('should create audit log for new loan', () => {
      const loan = createMockLoan('loan-audit-test');
      dataStore.addLoan(loan);

      const data = dataStore.get();
      const loanLog = data.auditLogs.find(log => log.action === 'LOAN_CREATE');
      expect(loanLog).toBeDefined();
    });
  });

  describe('addPayment', () => {
    it('should add a payment and update EMI schedule', () => {
      const loan = createMockLoan('loan-pay-1');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-pay-1',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const payments = updated.payments.filter(p => p.loan_id === 'loan-pay-1');
      expect(payments).toHaveLength(1);
      expect(payments[0].amount_paid).toBe(2750);
    });

    it('should mark EMI as PAID when fully paid', () => {
      const loan = createMockLoan('loan-pay-2');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-pay-2',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-pay-2');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PAID);
    });

    it('should mark EMI as PARTIAL when partially paid', () => {
      const loan = createMockLoan('loan-pay-3');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-pay-3',
        payment_date: '2024-01-08',
        amount_paid: 1000,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 1000 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-pay-3');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PARTIAL);
    });

    it('should throw error when payment exceeds outstanding amount', () => {
      const loan = createMockLoan('loan-pay-4');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      expect(() => {
        dataStore.addPayment({
          loan_id: 'loan-pay-4',
          payment_date: '2024-01-08',
          amount_paid: 50000,
          payment_type: 'REGULAR',
          mode_splits: [{ mode: 'Cash', amount: 50000 }],
          collected_by: 'Admin',
        });
      }).toThrow(/Overpayment Violation/);
    });

    it('should throw error when loan not found', () => {
      expect(() => {
        dataStore.addPayment({
          loan_id: 'non-existent',
          payment_date: '2024-01-08',
          amount_paid: 1000,
          payment_type: 'REGULAR',
          mode_splits: [{ mode: 'Cash', amount: 1000 }],
          collected_by: 'Admin',
        });
      }).toThrow('Loan context not found');
    });

    it('should allocate interest before principal', () => {
      const loan = createMockLoan('loan-pay-5');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-pay-5',
        payment_date: '2024-01-08',
        amount_paid: 300,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 300 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-pay-5');
      expect(updatedLoan?.schedule[0].paid_interest).toBe(250);
      expect(updatedLoan?.schedule[0].paid_principal).toBe(50);
    });

    it('should close loan when all EMIs are paid', () => {
      const loan = createMockLoan('loan-pay-6');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      const totalPayable = 2750 * 4;
      dataStore.addPayment({
        loan_id: 'loan-pay-6',
        payment_date: '2024-01-08',
        amount_paid: totalPayable,
        payment_type: 'BULK',
        mode_splits: [{ mode: 'Cash', amount: totalPayable }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-pay-6');
      expect(updatedLoan?.loan_status).toBe(LoanStatus.CLOSED);
    });
  });

  describe('updatePayment', () => {
    it('should update payment amount', () => {
      const loan = createMockLoan('loan-update-1');
      const payment: Payment = {
        payment_id: 'payment-update-1',
        loan_id: 'loan-update-1',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
        is_deleted: false,
        created_at: '2024-01-08T00:00:00.000Z',
      };

      const data = dataStore.get();
      data.loans.push(loan);
      data.payments.push(payment);
      dataStore.save(data);

      dataStore.updatePayment('payment-update-1', {
        payment_date: '2024-01-08',
        amount_paid: 2000,
        mode_splits: [{ mode: 'Cash', amount: 2000 }],
      });

      const updated = dataStore.get();
      const updatedPayment = updated.payments.find(p => p.payment_id === 'payment-update-1');
      expect(updatedPayment?.amount_paid).toBe(2000);
    });

    it('should throw error when updated amount exceeds outstanding', () => {
      const loan = createMockLoan('loan-update-2');
      const payment: Payment = {
        payment_id: 'payment-update-2',
        loan_id: 'loan-update-2',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
        is_deleted: false,
        created_at: '2024-01-08T00:00:00.000Z',
      };

      const data = dataStore.get();
      data.loans.push(loan);
      data.payments.push(payment);
      dataStore.save(data);

      expect(() => {
        dataStore.updatePayment('payment-update-2', {
          payment_date: '2024-01-08',
          amount_paid: 50000,
          mode_splits: [{ mode: 'Cash', amount: 50000 }],
        });
      }).toThrow(/Overpayment Violation/);
    });
  });

  describe('deletePayment', () => {
    it('should soft delete payment', () => {
      const loan = createMockLoan('loan-delete-1');
      const payment: Payment = {
        payment_id: 'payment-delete-1',
        loan_id: 'loan-delete-1',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
        is_deleted: false,
        created_at: '2024-01-08T00:00:00.000Z',
      };

      const data = dataStore.get();
      data.loans.push(loan);
      data.payments.push(payment);
      dataStore.save(data);

      dataStore.deletePayment('payment-delete-1');

      const updated = dataStore.get();
      const deletedPayment = updated.payments.find(p => p.payment_id === 'payment-delete-1');
      expect(deletedPayment?.is_deleted).toBe(true);
    });

    it('should recalculate loan after payment deletion', () => {
      const loan = createMockLoan('loan-delete-2');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      // Add a payment
      dataStore.addPayment({
        loan_id: 'loan-delete-2',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      let updated = dataStore.get();
      let updatedLoan = updated.loans.find(l => l.loan_id === 'loan-delete-2');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PAID);

      // Find and delete the payment
      const paymentId = updated.payments.find(p => p.loan_id === 'loan-delete-2')?.payment_id;
      dataStore.deletePayment(paymentId!);

      updated = dataStore.get();
      updatedLoan = updated.loans.find(l => l.loan_id === 'loan-delete-2');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PENDING);
    });
  });

  describe('softDelete', () => {
    it('should soft delete a loan and its payments', () => {
      const loan = createMockLoan('loan-soft-1');
      const payment: Payment = {
        payment_id: 'payment-soft-1',
        loan_id: 'loan-soft-1',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
        is_deleted: false,
        created_at: '2024-01-08T00:00:00.000Z',
      };

      const data = dataStore.get();
      data.loans.push(loan);
      data.payments.push(payment);
      dataStore.save(data);

      dataStore.softDelete('loan', 'loan-soft-1');

      const updated = dataStore.get();
      const deletedLoan = updated.loans.find(l => l.loan_id === 'loan-soft-1');
      const deletedPayment = updated.payments.find(p => p.payment_id === 'payment-soft-1');
      expect(deletedLoan?.loan_status).toBe(LoanStatus.DELETED);
      expect(deletedPayment?.is_deleted).toBe(true);
    });

    it('should soft delete a borrower and clear group', () => {
      const borrower = createMockBorrower('borrower-soft-1', { group_id: 'group-1' });
      const data = dataStore.get();
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.softDelete('borrower', 'borrower-soft-1');

      const updated = dataStore.get();
      const deletedBorrower = updated.borrowers.find(b => b.borrower_id === 'borrower-soft-1');
      expect(deletedBorrower?.status).toBe('Deleted');
      expect(deletedBorrower?.group_id).toBeNull();
    });

    it('should soft delete a group and cascade to loans', () => {
      const group = createMockGroup('group-soft-1');
      const loan = createMockLoan('loan-soft-2', { group_id: 'group-soft-1' });
      const payment: Payment = {
        payment_id: 'payment-soft-2',
        loan_id: 'loan-soft-2',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
        is_deleted: false,
        created_at: '2024-01-08T00:00:00.000Z',
      };

      const data = dataStore.get();
      data.groups.push(group);
      data.loans.push(loan);
      data.payments.push(payment);
      dataStore.save(data);

      dataStore.softDelete('group', 'group-soft-1');

      const updated = dataStore.get();
      const deletedGroup = updated.groups.find(g => g.group_id === 'group-soft-1');
      const deletedLoan = updated.loans.find(l => l.loan_id === 'loan-soft-2');
      const deletedPayment = updated.payments.find(p => p.payment_id === 'payment-soft-2');
      expect(deletedGroup?.status).toBe('Deleted');
      expect(deletedLoan?.loan_status).toBe(LoanStatus.DELETED);
      expect(deletedPayment?.is_deleted).toBe(true);
    });

    it('should soft delete a town', () => {
      const town = createMockTown('town-soft-1');
      const data = dataStore.get();
      data.towns.push(town);
      dataStore.save(data);

      dataStore.softDelete('town', 'town-soft-1');

      const updated = dataStore.get();
      const deletedTown = updated.towns.find(t => t.town_id === 'town-soft-1');
      expect(deletedTown?.status).toBe('Deleted');
    });
  });

  describe('addCatchupToLoan', () => {
    it('should add catchup borrower to existing loan', () => {
      const loan = createMockLoan('loan-catchup-1', { group_id: 'group-1' });
      const borrower = createMockBorrower('borrower-catchup-1');
      const data = dataStore.get();
      data.loans.push(loan);
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.addCatchupToLoan({
        parent_loan_id: 'loan-catchup-1',
        borrower_id: 'borrower-catchup-1',
        amount: 5000,
        emi: 1375,
        joining_week: 2,
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-catchup-1');
      expect(updatedLoan?.lending_amount).toBe(15000);
      expect(updatedLoan?.emi_amount).toBe(4125);
    });

    it('should create upfront payment for missed EMIs', () => {
      const loan = createMockLoan('loan-catchup-2', { group_id: 'group-1' });
      const borrower = createMockBorrower('borrower-catchup-2');
      const data = dataStore.get();
      data.loans.push(loan);
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.addCatchupToLoan({
        parent_loan_id: 'loan-catchup-2',
        borrower_id: 'borrower-catchup-2',
        amount: 5000,
        emi: 1375,
        joining_week: 3,
      });

      const updated = dataStore.get();
      const catchupPayment = updated.payments.find(p => p.payment_type === 'CATCHUP' && p.loan_id === 'loan-catchup-2');
      expect(catchupPayment).toBeDefined();
      expect(catchupPayment?.amount_paid).toBe(2750);
    });

    it('should update borrower group assignment', () => {
      const loan = createMockLoan('loan-catchup-3', { group_id: 'group-catchup-3' });
      const borrower = createMockBorrower('borrower-catchup-3');
      const data = dataStore.get();
      data.loans.push(loan);
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.addCatchupToLoan({
        parent_loan_id: 'loan-catchup-3',
        borrower_id: 'borrower-catchup-3',
        amount: 5000,
        emi: 1375,
        joining_week: 1,
      });

      const updated = dataStore.get();
      const updatedBorrower = updated.borrowers.find(b => b.borrower_id === 'borrower-catchup-3');
      expect(updatedBorrower?.group_id).toBe('group-catchup-3');
    });

    it('should update distribution_ref', () => {
      const loan = createMockLoan('loan-catchup-4', { group_id: 'group-1' });
      const borrower = createMockBorrower('borrower-catchup-4');
      const data = dataStore.get();
      data.loans.push(loan);
      data.borrowers.push(borrower);
      dataStore.save(data);

      dataStore.addCatchupToLoan({
        parent_loan_id: 'loan-catchup-4',
        borrower_id: 'borrower-catchup-4',
        amount: 5000,
        emi: 1375,
        joining_week: 1,
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-catchup-4');
      expect(updatedLoan?.distribution_ref?.['borrower-catchup-4']).toBe(5000);
    });

    it('should throw error when parent loan not found', () => {
      const borrower = createMockBorrower('borrower-catchup-5');
      const data = dataStore.get();
      data.borrowers.push(borrower);
      dataStore.save(data);

      expect(() => {
        dataStore.addCatchupToLoan({
          parent_loan_id: 'non-existent',
          borrower_id: 'borrower-catchup-5',
          amount: 5000,
          emi: 1375,
          joining_week: 1,
        });
      }).toThrow('Parent loan not found');
    });

    it('should change PAID EMIs to PARTIAL when catchup added', () => {
      const loan = createMockLoan('loan-catchup-6', { group_id: 'group-1' });
      const borrower = createMockBorrower('borrower-catchup-6');
      const data = dataStore.get();
      data.loans.push(loan);
      data.borrowers.push(borrower);
      dataStore.save(data);

      // Pay off an EMI
      dataStore.addPayment({
        loan_id: 'loan-catchup-6',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      let updated = dataStore.get();
      let updatedLoan = updated.loans.find(l => l.loan_id === 'loan-catchup-6');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PAID);

      // Add catchup
      dataStore.addCatchupToLoan({
        parent_loan_id: 'loan-catchup-6',
        borrower_id: 'borrower-catchup-6',
        amount: 5000,
        emi: 1375,
        joining_week: 1,
      });

      updated = dataStore.get();
      updatedLoan = updated.loans.find(l => l.loan_id === 'loan-catchup-6');
      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PARTIAL);
    });
  });

  describe('recalculateLoan', () => {
    it('should correctly allocate multiple payments in order', () => {
      const loan = createMockLoan('loan-recalc-1');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-recalc-1',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      dataStore.addPayment({
        loan_id: 'loan-recalc-1',
        payment_date: '2024-01-15',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-recalc-1');

      expect(updatedLoan?.schedule[0].status).toBe(EmiStatus.PAID);
      expect(updatedLoan?.schedule[1].status).toBe(EmiStatus.PAID);
      expect(updatedLoan?.schedule[2].status).toBe(EmiStatus.PENDING);
    });

    it('should handle deleted payments correctly', () => {
      const loan = createMockLoan('loan-recalc-2');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-recalc-2',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      let updated = dataStore.get();
      const payment = updated.payments.find(p => p.loan_id === 'loan-recalc-2');

      dataStore.deletePayment(payment!.payment_id);

      updated = dataStore.get();
      const updatedLoan = updated.loans.find(l => l.loan_id === 'loan-recalc-2');

      updatedLoan?.schedule.forEach(emi => {
        expect(emi.status).toBe(EmiStatus.PENDING);
        expect(emi.paid_principal).toBe(0);
        expect(emi.paid_interest).toBe(0);
      });
    });

    it('should create allocations for payments', () => {
      const loan = createMockLoan('loan-recalc-3');
      const data = dataStore.get();
      data.loans.push(loan);
      dataStore.save(data);

      dataStore.addPayment({
        loan_id: 'loan-recalc-3',
        payment_date: '2024-01-08',
        amount_paid: 2750,
        payment_type: 'REGULAR',
        mode_splits: [{ mode: 'Cash', amount: 2750 }],
        collected_by: 'Admin',
      });

      const updated = dataStore.get();
      expect(updated.allocations.length).toBeGreaterThan(0);
    });
  });

  describe('log', () => {
    it('should create audit log entry', () => {
      const dataBefore = dataStore.get();
      const initialLogCount = dataBefore.auditLogs.length;

      dataStore.log('entity-log-test', 'TEST_ACTION', 'Test details');

      const data = dataStore.get();
      expect(data.auditLogs).toHaveLength(initialLogCount + 1);
      const testLog = data.auditLogs.find(log =>
        log.entity_id === 'entity-log-test' && log.action === 'TEST_ACTION'
      );
      expect(testLog).toBeDefined();
      expect(testLog?.details).toBe('Test details');
    });

    it('should include timestamp in audit log', () => {
      dataStore.log('entity-timestamp-test', 'TIMESTAMP_TEST', 'Test details');

      const data = dataStore.get();
      const testLog = data.auditLogs.find(log => log.action === 'TIMESTAMP_TEST');
      expect(testLog?.timestamp).toBeDefined();
      expect(new Date(testLog!.timestamp).getTime()).not.toBeNaN();
    });
  });
});
