import { parseAbi } from "viem";

export const smartAccountAbi = parseAbi([
  "function owner() view returns (address)",

  "function entryPoint() view returns (address)",

  "function sessionKeys(address sessionKey) view returns (address invoiceContract, uint48 validAfter, uint48 validUntil, uint256 maxInvoiceAmount, uint256 remainingInvoiceValue, uint256 remainingInvoiceCount, uint256 maxGasCostPerOperation, uint256 remainingGasBudget, bool active)",

  "function sessionVersions(address sessionKey) view returns (uint256)",

  "function invoiceApprovals(bytes32 approvalId) view returns (address sessionKey, uint256 sessionVersion, uint256 amount, uint256 dueDate, bool approved, bool consumed)",

  "function executeSessionInvoice(address sessionKey, uint256 sessionVersion, bytes32 approvalId, uint256 amount, uint256 dueDate)",

  "function getDeposit() view returns (uint256)",

  "event ApprovedInvoiceExecuted(bytes32 indexed approvalId, address indexed sessionKey, uint256 indexed invoiceId, uint256 amount)",

  "event SessionGasReserved(address indexed sessionKey, bytes32 indexed userOpHash, uint256 reservedGasCost, uint256 remainingGasBudget)",
]);

export const invoicePaymentAbi = parseAbi([
  "function PAYMENT_TOKEN() view returns (address)",

  "function getInvoiceCount() view returns (uint256)",

  "function getInvoice(uint256 invoiceId) view returns ((uint256 id, address merchant, uint256 amount, uint256 dueDate, address payer, uint8 status))",

  "function createInvoice(uint256 amount, uint256 dueDate) returns (uint256 invoiceId)",

  "function getMerchantPolicy(address merchant) view returns ((uint256 maxInvoiceAmount, uint256 dailyInvoiceValueLimit, uint256 dailyInvoiceCountLimit, uint256 currentDay, uint256 dailyInvoiceValue, uint256 dailyInvoiceCount, bool configured) policy)",

  "event InvoiceCreated(uint256 indexed invoiceId, address indexed merchant, uint256 amount, uint256 dueDate)",
]);

export const entryPointAbi = parseAbi([
  "function getNonce(address sender, uint192 key) view returns (uint256)",

  "function balanceOf(address account) view returns (uint256)",

  "function getUserOpHash((address sender, uint256 nonce, bytes initCode, bytes callData, bytes32 accountGasLimits, uint256 preVerificationGas, bytes32 gasFees, bytes paymasterAndData, bytes signature) userOp) view returns (bytes32)",

  "function handleOps((address sender, uint256 nonce, bytes initCode, bytes callData, bytes32 accountGasLimits, uint256 preVerificationGas, bytes32 gasFees, bytes paymasterAndData, bytes signature)[] ops, address beneficiary)",

  "event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)",
]);
