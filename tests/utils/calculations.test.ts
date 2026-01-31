import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  calculateEndDate,
  generateEmiSchedule,
  getAggregatedLoanStatus,
  calculateOverdueAmount
} from '../../utils/calculations';
import { TenureType, EmiStatus, LoanStatus, LoanType } from '../../types';
import type { Loan, EmiScheduleEntry } from '../../types';

// Mock uuid to return predictable values
vi.mock('uuid', () => ({
  v4: vi.fn(() => 'mock-uuid-123'),
}));

describe('calculateEndDate', () => {
  describe('weekly tenure', () => {
    it('should calculate end date correctly for weekly tenure', () => {
      const result = calculateEndDate('2024-01-01', 4, TenureType.WEEKLY);
      expect(result).toBe('2024-01-29');
    });

    it('should handle 12 weeks correctly', () => {
      const result = calculateEndDate('2024-01-01', 12, TenureType.WEEKLY);
      expect(result).toBe('2024-03-25');
    });

    it('should handle year boundary for weekly tenure', () => {
      const result = calculateEndDate('2024-12-15', 4, TenureType.WEEKLY);
      expect(result).toBe('2025-01-12');
    });
  });

  describe('monthly tenure', () => {
    it('should calculate end date correctly for monthly tenure', () => {
      const result = calculateEndDate('2024-01-15', 3, TenureType.MONTHLY);
      expect(result).toBe('2024-04-15');
    });

    it('should handle 12 months correctly', () => {
      const result = calculateEndDate('2024-01-01', 12, TenureType.MONTHLY);
      expect(result).toBe('2025-01-01');
    });

    it('should handle end of month dates', () => {
      const result = calculateEndDate('2024-01-31', 1, TenureType.MONTHLY);
      expect(result).toBe('2024-02-29'); // 2024 is a leap year
    });
  });

  describe('yearly tenure', () => {
    it('should calculate end date correctly for yearly tenure', () => {
      const result = calculateEndDate('2024-01-01', 2, TenureType.YEARLY);
      expect(result).toBe('2026-01-01');
    });

    it('should handle leap year dates', () => {
      const result = calculateEndDate('2024-02-29', 1, TenureType.YEARLY);
      expect(result).toBe('2025-02-28'); // 2025 is not a leap year
    });
  });

  describe('one-time tenure', () => {
    it('should add one month for one-time tenure', () => {
      const result = calculateEndDate('2024-06-15', 1, TenureType.ONE_TIME);
      expect(result).toBe('2024-07-15');
    });
  });
});

describe('generateEmiSchedule', () => {
  it('should generate correct number of EMI entries', () => {
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      4,
      TenureType.WEEKLY,
      10000,
      2600
    );

    expect(schedule).toHaveLength(4);
  });

  it('should assign correct EMI numbers sequentially', () => {
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      3,
      TenureType.MONTHLY,
      9000,
      3200
    );

    expect(schedule[0].emi_number).toBe(1);
    expect(schedule[1].emi_number).toBe(2);
    expect(schedule[2].emi_number).toBe(3);
  });

  it('should calculate correct due dates for weekly schedule', () => {
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      3,
      TenureType.WEEKLY,
      9000,
      3200
    );

    expect(schedule[0].due_date).toBe('2024-01-08');
    expect(schedule[1].due_date).toBe('2024-01-15');
    expect(schedule[2].due_date).toBe('2024-01-22');
  });

  it('should calculate correct due dates for monthly schedule', () => {
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-15',
      3,
      TenureType.MONTHLY,
      9000,
      3200
    );

    expect(schedule[0].due_date).toBe('2024-02-15');
    expect(schedule[1].due_date).toBe('2024-03-15');
    expect(schedule[2].due_date).toBe('2024-04-15');
  });

  it('should initialize all EMI entries as PENDING with zero payments', () => {
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      2,
      TenureType.MONTHLY,
      10000,
      5500
    );

    schedule.forEach(emi => {
      expect(emi.status).toBe(EmiStatus.PENDING);
      expect(emi.paid_principal).toBe(0);
      expect(emi.paid_interest).toBe(0);
      expect(emi.balance_amount).toBe(emi.emi_amount);
    });
  });

  it('should calculate correct principal and interest components', () => {
    // Loan: 10000 principal, EMI 2750 for 4 weeks
    // Total payable: 2750 * 4 = 11000
    // Interest: 11000 - 10000 = 1000
    // Principal per EMI: 10000 / 4 = 2500
    // Interest per EMI: 1000 / 4 = 250
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      4,
      TenureType.WEEKLY,
      10000,
      2750
    );

    expect(schedule[0].principal_component).toBe(2500);
    expect(schedule[0].interest_component).toBe(250);
    expect(schedule[0].emi_amount).toBe(2750);
  });

  it('should handle interest-free loan', () => {
    // When EMI * tenure equals the loan amount (no interest)
    const schedule = generateEmiSchedule(
      'loan-123',
      '2024-01-01',
      4,
      TenureType.WEEKLY,
      10000,
      2500 // Exactly matches principal
    );

    expect(schedule[0].principal_component).toBe(2500);
    expect(schedule[0].interest_component).toBe(0);
  });

  it('should assign loan_id to all entries', () => {
    const schedule = generateEmiSchedule(
      'my-loan-id',
      '2024-01-01',
      3,
      TenureType.MONTHLY,
      6000,
      2200
    );

    schedule.forEach(emi => {
      expect(emi.loan_id).toBe('my-loan-id');
    });
  });
});

describe('getAggregatedLoanStatus', () => {
  const createMockLoan = (overrides: Partial<Loan> = {}): Loan => ({
    loan_id: 'loan-123',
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
    created_date: '2024-01-01',
    schedule: [],
    ...overrides,
  });

  const createMockEmi = (overrides: Partial<EmiScheduleEntry> = {}): EmiScheduleEntry => ({
    emi_id: 'emi-123',
    loan_id: 'loan-123',
    emi_number: 1,
    due_date: '2024-01-08',
    emi_amount: 2750,
    principal_component: 2500,
    interest_component: 250,
    paid_principal: 0,
    paid_interest: 0,
    balance_amount: 2750,
    status: EmiStatus.PENDING,
    last_updated_at: '2024-01-01',
    ...overrides,
  });

  it('should return CLOSED for already closed loans', () => {
    const loan = createMockLoan({ loan_status: LoanStatus.CLOSED });
    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.CLOSED);
  });

  it('should return OVERDUE when there are unpaid EMIs past due date', () => {
    const pastDate = '2020-01-01'; // Definitely in the past
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ due_date: pastDate, status: EmiStatus.PENDING }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.OVERDUE);
  });

  it('should return OVERDUE for partial payment past due date', () => {
    const pastDate = '2020-01-01';
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ due_date: pastDate, status: EmiStatus.PARTIAL }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.OVERDUE);
  });

  it('should not mark as OVERDUE when past EMI is fully PAID', () => {
    const pastDate = '2020-01-01';
    const futureDate = '2030-12-31';
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ emi_number: 1, due_date: pastDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 2, due_date: futureDate, status: EmiStatus.PENDING }),
        createMockEmi({ emi_number: 3, due_date: futureDate, status: EmiStatus.PENDING }),
        createMockEmi({ emi_number: 4, due_date: futureDate, status: EmiStatus.PENDING }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.ACTIVE);
  });

  it('should return ENDING_SOON when 2 EMIs remaining', () => {
    const futureDate = '2030-12-31';
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ emi_number: 1, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 2, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 3, due_date: futureDate, status: EmiStatus.PENDING }),
        createMockEmi({ emi_number: 4, due_date: futureDate, status: EmiStatus.PENDING }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.ENDING_SOON);
  });

  it('should return ENDING_SOON when 1 EMI remaining', () => {
    const futureDate = '2030-12-31';
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ emi_number: 1, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 2, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 3, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 4, due_date: futureDate, status: EmiStatus.PENDING }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.ENDING_SOON);
  });

  it('should return ACTIVE when more than 2 EMIs remaining', () => {
    const futureDate = '2030-12-31';
    const loan = createMockLoan({
      schedule: [
        createMockEmi({ emi_number: 1, due_date: futureDate, status: EmiStatus.PAID }),
        createMockEmi({ emi_number: 2, due_date: futureDate, status: EmiStatus.PENDING }),
        createMockEmi({ emi_number: 3, due_date: futureDate, status: EmiStatus.PENDING }),
        createMockEmi({ emi_number: 4, due_date: futureDate, status: EmiStatus.PENDING }),
      ],
    });

    expect(getAggregatedLoanStatus(loan)).toBe(LoanStatus.ACTIVE);
  });
});

describe('calculateOverdueAmount', () => {
  const createMockLoan = (schedule: EmiScheduleEntry[]): Loan => ({
    loan_id: 'loan-123',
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
    created_date: '2024-01-01',
    schedule,
  });

  const createMockEmi = (overrides: Partial<EmiScheduleEntry> = {}): EmiScheduleEntry => ({
    emi_id: 'emi-123',
    loan_id: 'loan-123',
    emi_number: 1,
    due_date: '2024-01-08',
    emi_amount: 2750,
    principal_component: 2500,
    interest_component: 250,
    paid_principal: 0,
    paid_interest: 0,
    balance_amount: 2750,
    status: EmiStatus.PENDING,
    last_updated_at: '2024-01-01',
    ...overrides,
  });

  it('should return 0 when no EMIs are overdue', () => {
    const futureDate = '2030-12-31';
    const loan = createMockLoan([
      createMockEmi({ due_date: futureDate, balance_amount: 2750 }),
    ]);

    expect(calculateOverdueAmount(loan)).toBe(0);
  });

  it('should sum balance amounts of overdue unpaid EMIs', () => {
    const pastDate = '2020-01-01';
    const loan = createMockLoan([
      createMockEmi({ emi_number: 1, due_date: pastDate, balance_amount: 2750, status: EmiStatus.PENDING }),
      createMockEmi({ emi_number: 2, due_date: pastDate, balance_amount: 2750, status: EmiStatus.PENDING }),
    ]);

    expect(calculateOverdueAmount(loan)).toBe(5500);
  });

  it('should exclude PAID EMIs from overdue calculation', () => {
    const pastDate = '2020-01-01';
    const loan = createMockLoan([
      createMockEmi({ emi_number: 1, due_date: pastDate, balance_amount: 0, status: EmiStatus.PAID }),
      createMockEmi({ emi_number: 2, due_date: pastDate, balance_amount: 2750, status: EmiStatus.PENDING }),
    ]);

    expect(calculateOverdueAmount(loan)).toBe(2750);
  });

  it('should include partial payments in overdue calculation', () => {
    const pastDate = '2020-01-01';
    const loan = createMockLoan([
      createMockEmi({ emi_number: 1, due_date: pastDate, balance_amount: 1500, status: EmiStatus.PARTIAL }),
    ]);

    expect(calculateOverdueAmount(loan)).toBe(1500);
  });

  it('should only count past due dates, not future ones', () => {
    const pastDate = '2020-01-01';
    const futureDate = '2030-12-31';
    const loan = createMockLoan([
      createMockEmi({ emi_number: 1, due_date: pastDate, balance_amount: 2750, status: EmiStatus.PENDING }),
      createMockEmi({ emi_number: 2, due_date: futureDate, balance_amount: 2750, status: EmiStatus.PENDING }),
    ]);

    expect(calculateOverdueAmount(loan)).toBe(2750);
  });
});
