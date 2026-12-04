
(async () => {
  const user = await requireAuth();
  if (!user) return;
  await setOnline();

  const profile = await getMyProfile();
  document.getElementById('welcomeText').textContent =
    `You are logged in as ${profile?.full_name}. Start chatting!`;
  document.getElementById('hello').textContent = profile?.full_name || '';

  document.getElementById('logoutLink').addEventListener('click', (e) => {
    e.preventDefault(); logout();
  });

  // Load conversations
  const { data: parts } = await db
    .from('conversation_participants')
    .select('conversation_id')
    .eq('user_id', user.id);

  const convIds = (parts || []).map(p => p.conversation_id);
  const convListEl = document.getElementById('convList');

  if (convIds.length === 0) {
    convListEl.innerHTML = '<p style="color:#667781; font-size:14px;">No conversations yet. <a href="users.html" class="link">Find users →</a></p>';
    return;
  }

  // For each conversation, find the other participant
  const { data: allParts } = await db
    .from('conversation_participants')
    .select('conversation_id, user_id')
    .in('conversation_id', convIds);

  const otherIds = allParts.filter(p => p.user_id !== user.id).map(p => p.user_id);
  const { data: profiles } = await db.from('users').select('*').in('user_id', otherIds);

  convListEl.innerHTML = '';
  allParts.filter(p => p.user_id !== user.id).forEach(p => {
    const other = profiles.find(u => u.user_id === p.user_id);
    if (!other) return;
    const div = document.createElement('div');
    div.className = 'user-row';
    div.innerHTML = `
      <div class="avatar">${other.full_name[0].toUpperCase()}</div>
      <div class="user-info">
        <div class="name">${other.full_name}</div>
        <div class="sub"><span class="dot ${other.is_online ? 'online' : 'offline'}"></span>
          ${other.is_online ? 'Online' : 'Offline'}</div>
      </div>`;
    div.onclick = () => location.href = `chat.html?u=${other.user_id}`;
    convListEl.appendChild(div);
  });
})();