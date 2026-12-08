const USER_KEY = 'de_store_current_user';

export function loadUser() {
  try {
    const value = localStorage.getItem(USER_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

export function saveUser(user) {
  if (!user) {
    localStorage.removeItem(USER_KEY);
    return;
  }
  const { id, login, fullName, role } = user;
  localStorage.setItem(USER_KEY, JSON.stringify({ id, login, fullName, role }));
}
