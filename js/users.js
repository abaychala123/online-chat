
(async () => {
  const user = await requireAuth();
  if (!user) return;
  await setOnline();
  document.getElementById('logoutLink').addEventListener('click', e => { e.preventDefault(); logout(); });

  const resultsEl = document.getElementById('results');
  const searchEl = document.getElementById('search');

  async function load(term = '') {
    let query = db.from('users').select('*').neq('user_id', user.id).limit(50);
    if (term) {
      query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
    }
    const { data, error } = await query;
    if (error) { resultsEl.textContent = error.message; return; }
    resultsEl.innerHTML = '';
    if (!data.length) {
      resultsEl.innerHTML = '<p style="color:#667781;">No users found.</p>';
      return;
    }
    data.forEach(u => {
      const div = document.createElement('div');
      div.className = 'user-row';
      div.innerHTML = `
        <div class="avatar">${u.full_name[0].toUpperCase()}</div>
        <div class="user-info">
          <div class="name">${u.full_name}</div>
          <div class="sub"><span class="dot ${u.is_online ? 'online' : 'offline'}"></span>
            ${u.is_online ? 'Online' : 'Offline'} · ${u.email}</div>
        </div>
        <button class="btn" style="width:auto; padding:8px 14px; font-size:13px;">Chat</button>`;
      div.querySelector('button').onclick = async () => {
        const convId = await startConversation(user.id, u.user_id);
        location.href = `chat.html?c=${convId}`;
      };
      resultsEl.appendChild(div);
    });
  }

  searchEl.addEventListener('input', e => load(e.target.value.trim()));
  load();
})();

async function startConversation(me, otherId) {
  // Find existing conversation between these two users
  const { data: myConvs } = await db
    .from('conversation_participants').select('conversation_id').eq('user_id', me);
  const myIds = (myConvs || []).map(c => c.conversation_id);

  if (myIds.length) {
    const { data: shared } = await db
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', otherId)
      .in('conversation_id', myIds);
    if (shared && shared.length) return shared[0].conversation_id;
  }

  // Create new
  const { data: conv, error } = await db.from('conversations').insert({}).select().single();
  if (error) { alert(error.message); return null; }
  await db.from('conversation_participants').insert([
    { conversation_id: conv.conversation_id, user_id: me },
    { conversation_id: conv.conversation_id, user_id: otherId }
  ]);
  return conv.conversation_id;
}