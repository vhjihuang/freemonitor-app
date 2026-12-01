export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

export function validatePassword(password: string): { isValid: boolean; errorMessage: string | null } {
  if (!password) {
    return { isValid: false, errorMessage: '密码不能为空' };
  }

  if (password.length < 6) {
    return { isValid: false, errorMessage: '密码长度至少6位' };
  }

  if (!PASSWORD_REGEX.test(password)) {
    return { isValid: false, errorMessage: '密码必须包含大小写字母、数字和特殊字符' };
  }

  return { isValid: true, errorMessage: null };
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}