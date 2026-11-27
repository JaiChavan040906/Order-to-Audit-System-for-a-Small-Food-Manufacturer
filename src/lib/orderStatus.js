// Order status names and colours, shared by salesman and admin screens.
export const ORDER_STATUS = {
  QUEUED: { label: "Waiting for network", tone: "amber" }, // only on the phone, not in the database
  SUBMITTED: { label: "Submitted", tone: "blue" },
  APPROVED: { label: "Approved", tone: "green" },
  REJECTED: { label: "Rejected", tone: "red" },
  INVOICED: { label: "Invoiced", tone: "green" },
  DISPATCHED: { label: "Dispatched", tone: "slate" },
  CANCELLED: { label: "Cancelled", tone: "slate" },
};

// The normal path an order follows, for the status timeline.
export const ORDER_STEPS = ["SUBMITTED", "APPROVED", "INVOICED", "DISPATCHED"];
