export const ROLES = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
};

export const MOVEMENT_TYPES = {
  PURCHASE_RECEIPT: 'purchase_receipt',
  SALE_RESERVATION: 'sale_reservation',
  SALE_RESERVATION_RELEASE: 'sale_reservation_release',
  SALE_FULFILLMENT: 'sale_fulfillment',
  SALE_RETURN_RESTOCK: 'sale_return_restock',
  DAMAGE_REPORT: 'damage_report',
  DAMAGE_REMOVAL: 'damage_removal',
  STOCK_ADJUSTMENT: 'stock_adjustment',
  TRANSFER_DISPATCH: 'transfer_dispatch',
  TRANSFER_RECEIPT: 'transfer_receipt',
  PHYSICAL_VERIFICATION: 'physical_verification',
};

export const PO_STATUS = {
  DRAFT: 'draft',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  ORDERED: 'ordered',
  PARTIALLY_RECEIVED: 'partially_received',
  RECEIVED: 'received',
  CANCELLED: 'cancelled',
};

export const SO_STATUS = {
  DRAFT: 'draft',
  CONFIRMED: 'confirmed',
  PROCESSING: 'processing',
  FULFILLED: 'fulfilled',
  CANCELLED: 'cancelled',
};

export const TRANSFER_STATUS = {
  REQUESTED: 'requested',
  APPROVED: 'approved',
  DISPATCHED: 'dispatched',
  IN_TRANSIT: 'in_transit',
  RECEIVED: 'received',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};

export const TASK_STATUS = {
  TO_DO: 'todo',
  ACCEPTED: 'accepted',
  IN_PROGRESS: 'in_progress',
  SUBMITTED_FOR_REVIEW: 'submitted_for_review',
  VERIFIED_COMPLETED: 'verified_completed',
};

export const APPROVAL_TYPES = {
  HIGH_VALUE_PO: 'high_value_po',
  NEW_EMPLOYEE_ACCOUNT: 'new_employee_account',
  PRODUCT_ARCHIVAL: 'product_archival',
  WAREHOUSE_TRANSFER: 'warehouse_transfer',
  STOCK_ADJUSTMENT: 'stock_adjustment',
  DAMAGED_REMOVAL: 'damaged_removal',
  EMPLOYEE_LEAVE: 'employee_leave',
  EXCEPTIONAL_DISCOUNT: 'exceptional_discount',
  TASK_VERIFICATION: 'task_verification',
};

export const APPROVAL_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

export const roundCurrency = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;
