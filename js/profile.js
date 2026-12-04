
(async () => {
  const user = await requireAuth();
  if (!user) return;
  await setOnline();
  document.getElementById('logoutLink').addEventListener('click', e => { e.preventDefault(); logout(); });

  const profile = await getMyProfile();
  document.getElementById('full_name').value = profile.full_name;
  document.getElementById('email').value = profile.email;
  document.getElementById('status').value = profile.status || '';
  document.getElementById('profile_picture').value = profile.profile_picture || '';

  const msgEl = document.getElementById('msg');

  document.getElementById('saveBtn').onclick = async () => {
    const updates = {
      full_name: document.getElementById('full_name').value.trim(),
      status: document.getElementById('status').value.trim(),
      profile_picture: document.getElementById('profile_picture').value.trim() || null
    };
    const { error } = await db.from('users').update(updates).eq('user_id', user.id);
    if (error) { msgEl.className = 'msg error'; msgEl.textContent = error.message; }
    else { msgEl.className = 'msg success'; msgEl.textContent = 'Profile updated!'; }
  };

  document.getElementById('pwdBtn').onclick = async () => {
    const pwd = document.getElementById('newPwd').value;
    if (pwd.length < 6) { msgEl.className = 'msg error'; msgEl.textContent = 'Password must be at least 6 characters.'; return; }
    const { error } = await db.auth.updateUser({ password: pwd });
    if (error) { msgEl.className = 'msg error'; msgEl.textContent = error.message; }
    else { msgEl.className = 'msg success'; msgEl.textContent = 'Password changed!'; }
  };
})();