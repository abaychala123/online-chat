
(async () => {
  const user = await requireAuth();
  if (!user) return;
  const me = await getMyProfile();
  if (!me?.is_admin) {
    document.querySelector('.content').innerHTML =
      '<div class="card"><p style="color:#b71c1c;">Access denied. Admins only.</p></div>';
    return;
  }
  document.getElementById('logoutLink').addEventListener('click', e => { e.preventDefault(); logout(); });

  const { data: users } = await db.from('users').select('*').order('created_at', { ascending: false });
  const { count: msgCount } = await db.from('messages').select('*', { count: 'exact', head: true });
  const { count: convCount } = await db.from('conversations').select('*', { count: 'exact', head: true });

  document.getElementById('stats').innerHTML =
    `<strong>${users.length}</strong> users · <strong>${convCount || 0}</strong> conversations · <strong>${msgCount || 0}</strong> messages`;

  const list = document.getElementById('userList');
  users.forEach(u => {
    const div = document.createElement('div');
    div.className = 'user-row';
    div.innerHTML = `
      <div class="avatar">${u.full_name[0].toUpperCase()}</div>
      <div class="user-info">
        <div class="name">${u.full_name} ${u.is_admin ? '<span style="font-size:11px; color:#00a884;">(admin)</span>' : ''}</div>
        <div class="sub">${u.email} · ${u.is_online ? 'Online' : 'Offline'}</div>
      </div>
      <span style="font-size:12px; color:#667781;">${new Date(u.created_at).toLocaleDateString()}</span>`;
    list.appendChild(div);
  });
})();