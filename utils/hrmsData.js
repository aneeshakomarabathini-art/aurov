export function localDateKey(date = new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

export function normalizedStatus(value) {
  return String(value || '').trim().toLowerCase();
}

export function humanizeRole(value) {
  const raw = String(value || '').trim();
  if (!raw) return 'Employee';
  if (!raw.includes('_') && raw !== raw.toUpperCase()) return raw;
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
    .replace('Tele Caller Manager', 'CRM Manager')
    .replace('Tele Caller', 'CRM Executive')
    .replace('Operation Head', 'Operations Head')
    .replace('Hr Administration', 'HR & Administration')
    .replace('Accounts Finance', 'Accounts & Finance');
}

export function isApprovedLeaveForDate(leave, dateKey) {
  if (!normalizedStatus(leave?.status).includes('approved')) return false;
  const fromDate = String(leave?.fromDate || leave?.startDate || '').slice(0, 10);
  const toDate = String(leave?.toDate || leave?.endDate || '').slice(0, 10);
  return Boolean(fromDate && toDate && fromDate <= dateKey && dateKey <= toDate);
}

function userIdKey(item = {}) {
  const value = item.employeeUserId ?? item.requesterUserId ?? item.userId ?? item.id;
  return value === undefined || value === null ? '' : String(value).trim();
}

function employeeIdKey(item = {}) {
  const value = item.employeeId ?? item.staffId ?? item.executiveId;
  return value === undefined || value === null ? '' : String(value).trim().toLowerCase();
}

function activeEmployee(employee = {}) {
  const status = normalizedStatus(employee.status);
  const role = normalizedStatus(employee.role || employee.roleLabel);
  return employee.active !== false
    && status !== 'inactive'
    && !role.includes('managing_director')
    && !role.includes('managing director');
}

function mergeEmployee(employee = {}, attendance = {}) {
  return {
    ...employee,
    ...attendance,
    id: employee.id ?? attendance.employeeUserId ?? attendance.userId ?? attendance.id,
    employeeUserId: attendance.employeeUserId ?? attendance.userId ?? employee.id ?? employee.employeeUserId,
    employeeId: employee.employeeId ?? attendance.employeeId ?? attendance.staffId ?? '',
    employeeName: attendance.employeeName ?? attendance.name ?? employee.name ?? employee.fullName ?? 'Employee',
    name: attendance.employeeName ?? attendance.name ?? employee.name ?? employee.fullName ?? 'Employee',
    role: attendance.employeeRole ?? attendance.role ?? employee.roleLabel ?? employee.role ?? 'Employee',
    department: attendance.department ?? employee.department ?? 'General',
    designation: employee.designation ?? attendance.employeeRole ?? attendance.role ?? employee.roleLabel ?? employee.role ?? 'Employee',
    phone: employee.phone ?? employee.mobileNumber ?? employee.mobile ?? '',
    email: employee.email ?? '',
    avatar: employee.avatar ?? employee.profileImage ?? '',
    status: attendance.status ?? 'Not Marked',
    checkIn: attendance.checkIn ?? attendance.inTime ?? '--',
    checkOut: attendance.checkOut ?? attendance.outTime ?? '--',
    remarks: attendance.remarks ?? '',
    attendanceDate: attendance.attendanceDate ?? attendance.dateKey ?? attendance.date ?? '',
  };
}

function identityKey(item = {}) {
  return userIdKey(item) || employeeIdKey(item);
}

function dedupeByEmployee(items = []) {
  const seen = new Set();
  return items.filter(item => {
    const key = identityKey(item) || String(item.leaveId || item.id || Math.random());
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildHrmsSnapshot({ employees = [], attendance = [], leaves = [], dateKey = localDateKey() } = {}) {
  const activeEmployees = (Array.isArray(employees) ? employees : []).filter(activeEmployee);
  const attendanceRows = Array.isArray(attendance) ? attendance : [];
  const leaveRows = Array.isArray(leaves) ? leaves : [];

  const attendanceByUserId = new Map();
  const attendanceByEmployeeId = new Map();
  attendanceRows.forEach(row => {
    const userKey = userIdKey(row);
    const employeeKey = employeeIdKey(row);
    if (userKey) attendanceByUserId.set(userKey, row);
    if (employeeKey) attendanceByEmployeeId.set(employeeKey, row);
  });

  let allEmployees = activeEmployees.map(employee => {
    const attendanceRow = attendanceByUserId.get(userIdKey(employee))
      || attendanceByEmployeeId.get(employeeIdKey(employee))
      || {};
    return mergeEmployee(employee, attendanceRow);
  });

  if (!allEmployees.length) {
    allEmployees = attendanceRows.map(row => mergeEmployee({}, row));
  } else {
    const known = new Set(allEmployees.map(identityKey).filter(Boolean));
    attendanceRows.forEach(row => {
      const key = identityKey(row);
      if (!key || known.has(key)) return;
      allEmployees.push(mergeEmployee({}, row));
      known.add(key);
    });
  }

  const currentLeaves = leaveRows.filter(leave => isApprovedLeaveForDate(leave, dateKey));
  const employeeByUserId = new Map();
  const employeeByEmployeeId = new Map();
  allEmployees.forEach(employee => {
    const userKey = userIdKey(employee);
    const employeeKey = employeeIdKey(employee);
    if (userKey) employeeByUserId.set(userKey, employee);
    if (employeeKey) employeeByEmployeeId.set(employeeKey, employee);
  });

  const approvedLeaves = dedupeByEmployee(currentLeaves.map(leave => {
    const employee = employeeByUserId.get(userIdKey(leave))
      || employeeByEmployeeId.get(employeeIdKey(leave))
      || {};
    return {
      ...employee,
      ...leave,
      id: leave.leaveId ?? leave.id,
      employeeUserId: leave.requesterUserId ?? leave.employeeUserId ?? employee.employeeUserId ?? employee.id,
      employeeId: leave.employeeId ?? leave.staffId ?? employee.employeeId ?? '',
      employeeName: leave.employeeName ?? leave.requesterName ?? leave.name ?? employee.employeeName ?? employee.name ?? 'Employee',
      name: leave.employeeName ?? leave.requesterName ?? leave.name ?? employee.employeeName ?? employee.name ?? 'Employee',
      role: leave.employeeRole ?? leave.requesterRole ?? leave.role ?? employee.role ?? 'Employee',
      department: employee.department ?? leave.department ?? 'General',
      leaveType: leave.leaveType ?? leave.type ?? 'Leave',
      fromDate: leave.fromDate ?? leave.startDate ?? '',
      toDate: leave.toDate ?? leave.endDate ?? '',
      approvedBy: leave.approvedBy ?? leave.reviewedBy ?? '',
      reason: leave.reason ?? leave.message ?? '',
      status: 'Approved',
    };
  }));

  const leaveKeys = new Set(approvedLeaves.map(identityKey).filter(Boolean));
  allEmployees = allEmployees.map(employee => ({
    ...employee,
    onApprovedLeave: leaveKeys.has(identityKey(employee)),
  }));

  const present = [];
  const late = [];
  const absent = [];

  allEmployees.forEach(employee => {
    const status = normalizedStatus(employee.status);
    const onLeave = leaveKeys.has(identityKey(employee));
    if (status.includes('late')) {
      late.push(employee);
      return;
    }
    if (status.includes('present')) {
      present.push(employee);
      return;
    }
    if (!onLeave && (status.includes('absent') || status.includes('check-in closed') || status === 'closed')) {
      absent.push(employee);
    }
  });

  const byName = (a, b) => String(a.employeeName || a.name || '').localeCompare(String(b.employeeName || b.name || ''));
  allEmployees.sort(byName);
  present.sort(byName);
  late.sort(byName);
  absent.sort(byName);
  approvedLeaves.sort(byName);

  return {
    dateKey,
    all: allEmployees,
    present,
    absent,
    late,
    approvedLeaves,
    counts: {
      all: allEmployees.length,
      present: present.length,
      absent: absent.length,
      late: late.length,
      approvedLeaves: approvedLeaves.length,
    },
  };
}

export function rowsFromResult(result) {
  if (!result?.ok) return [];
  return Array.isArray(result.data) ? result.data : [];
}

export function formatLongDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
