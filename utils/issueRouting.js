function text(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') {
    return [
      value.role,
      value.reporterRole,
      value.senderRole,
      value.employeeRole,
      value.executiveRole,
      value.department,
      value.designation,
      value.sourceKey,
      value.source,
      value.system,
      value.group,
      value.reportGroup,
      value.customerName,
      value.customerId,
      value.reporterName,
      value.senderName,
      value.email,
      value.reporterEmail,
    ]
      .filter(Boolean)
      .join(' ');
  }
  return String(value);
}

function lower(value) {
  return text(value).toLowerCase();
}

export function normalizeIssueTarget(item = {}, fallback = '') {
  const targetText = lower([
    item.target,
    item.sendTo,
    item.sentTo,
    item.to,
    item.recipient,
    item.receiver,
    item.inbox,
  ].filter(Boolean).join(' '));

  if (targetText.includes('admin') || targetText.includes('operation') || targetText.includes('operations') || targetText.includes('oh')) {
    return 'OPERATIONS_HEAD';
  }

  if (targetText.includes('manager')) {
    return 'MANAGER';
  }

  const fallbackText = lower(fallback);
  if (fallbackText.includes('admin') || fallbackText.includes('operation')) return 'OPERATIONS_HEAD';
  if (fallbackText.includes('manager')) return 'MANAGER';

  return '';
}

export function isCustomerIssue(item = {}) {
  const roleText = lower([
    item.role,
    item.reporterRole,
    item.senderRole,
    item.employeeRole,
    item.executiveRole,
    item.department,
    item.designation,
    item.reportGroup,
    item.group,
    item.system,
    item.sourceKey,
    item.source,
  ].filter(Boolean).join(' '));

  if (roleText.includes('customer')) return true;

  const sourceText = lower([item.sourceKey, item.source, item.system, item.group, item.reportGroup].filter(Boolean).join(' '));
  if (sourceText.includes('customer')) return true;

  const hasCustomerId = item.customerId !== undefined && item.customerId !== null && String(item.customerId).trim() !== '';
  const hasEmployeeId = item.employeeId || item.executiveId || item.staffId;
  return hasCustomerId && !hasEmployeeId;
}

export function isOperationsHeadTargetIssue(item = {}) {
  if (isCustomerIssue(item)) return true;
  return normalizeIssueTarget(item, '') === 'OPERATIONS_HEAD';
}

// Backward-compatible alias.
export function isAdminTargetIssue(item = {}) {
  return isOperationsHeadTargetIssue(item);
}

export function isManagerTargetIssue(item = {}) {
  if (isCustomerIssue(item)) return false;
  return normalizeIssueTarget(item, 'Manager') === 'MANAGER';
}

function roleOnlyText(item = {}) {
  return lower([
    item.role,
    item.reporterRole,
    item.senderRole,
    item.employeeRole,
    item.executiveRole,
    item.department,
    item.designation,
  ].filter(Boolean).join(' '));
}

function roleSourceText(item = {}) {
  return lower([
    roleOnlyText(item),
    item.sourceKey,
    item.source,
  ].filter(Boolean).join(' '));
}

function isManagerOrAdminRole(textValue) {
  const value = lower(textValue);
  return value.includes('manager') || value.includes('admin') || value.includes('operation head') || value.includes('managing director');
}

export function issueMatchesManagerInbox(item = {}, managerRole = '') {
  if (!isManagerTargetIssue(item)) return false;

  const roleText = roleOnlyText(item);
  const value = roleSourceText(item);
  if (!value || isManagerOrAdminRole(roleText) || value.includes('customer')) return false;

  const role = String(managerRole || '').toUpperCase();

  if (role === 'SALES_MANAGER') {
    return value.includes('sales') || value.includes('se_executive') || value.includes('se_');
  }

  if (role === 'TELE_CALLER_MANAGER' || role === 'CRM_MANAGER') {
    return value.includes('tele') || value.includes('crm') || value.includes('te_');
  }

  if (role === 'MARKETING_MANAGER') {
    return value.includes('marketing') || value.includes('me_');
  }

  return false;
}

export function issueMatchesOperationsHeadInbox(item = {}) {
  return isOperationsHeadTargetIssue(item);
}

// Backward-compatible alias.
export function issueMatchesAdminInbox(item = {}) {
  return issueMatchesOperationsHeadInbox(item);
}

export function adminReportGroup(item = {}) {
  if (isCustomerIssue(item)) return 'customer';
  const value = roleSourceText(item);
  if (value.includes('sales')) return 'sales';
  if (value.includes('marketing')) return 'marketing';
  if (value.includes('tele') || value.includes('crm')) return 'telecaller';
  return 'customer';
}
