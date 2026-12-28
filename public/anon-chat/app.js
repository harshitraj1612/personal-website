const state = {
  token: sessionStorage.getItem('anon_chat_token') || '',
  username: '',
  color: '#70a1ff',
  localMode: false,
  channel: null,
  pendingAttachment: null,
  eventSource: null,
  recorder: null,
  recChunks: [],
  recStart: 0,
  recTimerId: 0,
  recCancelled: false,
  typingTimer: 0,
  lastTypingSent: 0,
  reactedMsgs: new Set(JSON.parse(sessionStorage.getItem('anon_reacted_msgs') || '[]')),
};

const el = {
  onlineCount: document.getElementById('online-count'),
  identityDot: document.getElementById('identity-dot'),
  identityName: document.getElementById('identity-name'),
  newIdBtn: document.getElementById('new-id-btn'),
  messages: document.getElementById('messages'),
  emptyState: document.getElementById('empty-state'),
  dropZone: document.getElementById('drop-zone'),
  composer: document.getElementById('composer'),
  msgInput: document.getElementById('msg-input'),
  sendBtn: document.getElementById('send-btn'),
  mediaInput: document.getElementById('media-input'),
  fileInput: document.getElementById('file-input'),
  photoVideoBtn: document.getElementById('photo-video-btn'),
  fileBtn: document.getElementById('file-btn'),
  voiceBtn: document.getElementById('voice-btn'),
  emojiBtn: document.getElementById('emoji-btn'),
  emojiBar: document.getElementById('emoji-bar'),
  typingIndicator: document.getElementById('typing-indicator'),
  typingText: document.getElementById('typing-text'),
  scrollBottomBtn: document.getElementById('scroll-bottom-btn'),
  pendingBar: document.getElementById('pending-bar'),
  pendingKind: document.getElementById('pending-kind'),
  pendingName: document.getElementById('pending-name'),
  pendingSize: document.getElementById('pending-size'),
  clearPending: document.getElementById('clear-pending'),
  recordingBar: document.getElementById('recording-bar'),
  recTimer: document.getElementById('rec-timer'),
  cancelRecBtn: document.getElementById('cancel-rec-btn'),
  stopRecBtn: document.getElementById('stop-rec-btn'),
  lightbox: document.getElementById('lightbox'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxClose: document.getElementById('lightbox-close'),
  toast: document.getElementById('toast'),
};

function showToast(text) {
  el.toast.textContent = text;
  el.toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    el.toast.hidden = true;
  }, 3200);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(sec) {
  const m = Math.floor(sec / 60);
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function inferKind(file) {
  if (file.type.startsWith('image/')) return 'photo';
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'voice';
  return 'file';
}

function renderMessage(msg) {
  if (el.emptyState) el.emptyState.hidden = true;

  const item = document.createElement('article');
  item.className = `msg${msg.username === state.username ? ' is-self' : ''}`;

  const meta = document.createElement('div');
  meta.className = 'msg-meta';
  const author = document.createElement('span');
  author.className = 'msg-author';
  author.style.color = msg.color || '#70a1ff';
  author.textContent = msg.username;

  const time = document.createElement('time');
  time.textContent = new Date(msg.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  meta.append(author, time);

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble';

  const textEl = document.createElement('p');
  textEl.className = 'msg-text';
  textEl.textContent = msg.text || '';
  bubble.append(textEl);

  if (msg.attachment) {
    const att = msg.attachment;
    const mediaWrap = document.createElement('div');
    mediaWrap.className = 'msg-media';

    if (att.kind === 'photo') {
      const img = document.createElement('img');
      img.className = 'msg-photo';
      img.src = att.url;
      img.alt = att.name || 'Shared photo';
      img.addEventListener('click', () => {
        el.lightboxImg.src = att.url;
        el.lightbox.hidden = false;
      });
      mediaWrap.append(img);
    } else if (att.kind === 'video') {
      const video = document.createElement('video');
      video.className = 'msg-video';
      video.src = att.url;
      video.controls = true;
      video.playsInline = true;
      mediaWrap.append(video);
    } else if (att.kind === 'voice') {
      const voiceWrap = document.createElement('div');
      voiceWrap.className = 'msg-voice';
      const audio = document.createElement('audio');
      audio.src = att.url;
      audio.controls = true;
      const label = document.createElement('small');
      label.textContent = att.duration ? `Voice message · ${att.duration}` : 'Voice message';
      voiceWrap.append(audio, label);
      mediaWrap.append(voiceWrap);
    } else {
      const link = document.createElement('a');
      link.className = 'file-card';
      link.href = att.url;
      link.download = att.name || 'file';
      const info = document.createElement('div');
      info.className = 'file-meta';
      const strong = document.createElement('strong');
      strong.textContent = att.name || 'Attachment';
      const small = document.createElement('small');
      small.textContent = formatBytes(att.size || 0);
      info.append(strong, small);
      const dl = document.createElement('span');
      dl.textContent = '↓';
      link.append(info, dl);
      mediaWrap.append(link);
    }
    bubble.append(mediaWrap);
  }

  item.append(meta, bubble);

  const reactRow = document.createElement('div');
  reactRow.className = 'msg-reactions';
  const countsWrap = document.createElement('div');
  countsWrap.className = 'msg-reactions';
  countsWrap.dataset.reactCounts = msg.id;

  if (msg.myReaction) markReacted(msg.id);
  const alreadyReacted = state.reactedMsgs.has(msg.id);
  updateReactionCounts(countsWrap, msg.id, msg.reactions || {});
  reactRow.append(countsWrap);

  if (!alreadyReacted) {
    const quick = document.createElement('div');
    quick.className = 'react-quick';
    quick.dataset.reactQuick = msg.id;
    ['❤️', '😂', '🔥', '👍'].forEach((emoji) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'react-add';
      btn.textContent = emoji;
      btn.title = `React with ${emoji}`;
      btn.addEventListener('click', () => sendReaction(msg.id, emoji));
      quick.append(btn);
    });
    reactRow.append(quick);
  }
  item.append(reactRow);

  const nearBottom = el.messages.scrollHeight - el.messages.scrollTop - el.messages.clientHeight < 120;
  el.messages.append(item);
  while (el.messages.querySelectorAll('.msg').length > 300) {
    el.messages.querySelector('.msg')?.remove();
  }
  if (nearBottom || msg.username === state.username) {
    el.messages.scrollTop = el.messages.scrollHeight;
    el.scrollBottomBtn.hidden = true;
  } else {
    el.scrollBottomBtn.hidden = false;
  }
}

function markReacted(msgId) {
  state.reactedMsgs.add(msgId);
  try {
    sessionStorage.setItem('anon_reacted_msgs', JSON.stringify([...state.reactedMsgs].slice(-300)));
  } catch {}
  el.messages.querySelector(`[data-react-quick="${msgId}"]`)?.remove();
}

function updateReactionCounts(container, msgId, reactions) {
  if (!container) return;
  const locked = state.reactedMsgs.has(msgId);
  container.innerHTML = '';
  for (const [emoji, count] of Object.entries(reactions || {})) {
    if (!count) continue;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'react-chip';
    chip.textContent = `${emoji} ${count}`;
    if (locked) {
      chip.disabled = true;
      chip.style.cursor = 'default';
    } else {
      chip.addEventListener('click', () => sendReaction(msgId, emoji));
    }
    container.append(chip);
  }
}

function showTyping(username) {
  if (!username || username === state.username) return;
  el.typingText.textContent = `${username} is typing…`;
  el.typingIndicator.hidden = false;
  clearTimeout(state.typingTimer);
  state.typingTimer = setTimeout(() => {
    el.typingIndicator.hidden = true;
  }, 2400);
}

async function sendReaction(id, emoji) {
  if (state.reactedMsgs.has(id)) return;
  markReacted(id);
  if (state.localMode) {
    const countsWrap = el.messages.querySelector(`[data-react-counts="${id}"]`);
    const saved = JSON.parse(localStorage.getItem('anon_room_demo_history') || '[]');
    const target = saved.find((m) => m.id === id);
    const reactions = target?.reactions || {};
    reactions[emoji] = (reactions[emoji] || 0) + 1;
    if (target) {
      target.reactions = reactions;
      try { localStorage.setItem('anon_room_demo_history', JSON.stringify(saved)); } catch {}
    }
    updateReactionCounts(countsWrap, id, reactions);
    state.channel?.postMessage({ type: 'react', id, reactions });
    return;
  }
  try {
    const res = await fetch('/api/react', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: state.token, id, emoji }),
    });
    if (res.ok) {
      const data = await res.json();
      const countsWrap = el.messages.querySelector(`[data-react-counts="${id}"]`);
      updateReactionCounts(countsWrap, id, data.reactions);
    }
  } catch {}
}

function notifyTyping() {
  const now = Date.now();
  if (now - state.lastTypingSent < 1500) return;
  state.lastTypingSent = now;
  if (state.localMode) {
    state.channel?.postMessage({ type: 'typing', username: state.username });
    return;
  }
  fetch('/api/typing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: state.token }),
  }).catch(() => {});
}

const LOCAL_ADJ = ['Silent', 'Velvet', 'Neon', 'Cosmic', 'Obsidian', 'Silver', 'Lunar', 'Crimson', 'Cobalt', 'Amber'];
const LOCAL_NOUN = ['Fox', 'Comet', 'Owl', 'Lynx', 'Nebula', 'Falcon', 'Drifter', 'Prism', 'Nova', 'Voyager'];
const LOCAL_COLORS = ['#ff6b81', '#70a1ff', '#7bed9f', '#eccc68', '#a29bfe', '#ff7f50'];

function createLocalIdentity() {
  const name = `${LOCAL_ADJ[Math.floor(Math.random() * LOCAL_ADJ.length)]}${LOCAL_NOUN[Math.floor(Math.random() * LOCAL_NOUN.length)]}-${100 + Math.floor(Math.random() * 900)}`;
  const color = LOCAL_COLORS[Math.floor(Math.random() * LOCAL_COLORS.length)];
  return { token: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, username: name, color };
}

function initLocalMode(forceNew = false) {
  state.localMode = true;
  let saved = null;
  if (!forceNew) {
    try { saved = JSON.parse(sessionStorage.getItem('anon_chat_local_id') || 'null'); } catch {}
  }
  const id = saved || createLocalIdentity();
  sessionStorage.setItem('anon_chat_local_id', JSON.stringify(id));
  state.token = id.token;
  state.username = id.username;
  state.color = id.color;
  el.identityName.textContent = id.username;
  el.identityDot.style.background = id.color;
  el.onlineCount.textContent = '1';

  if (!state.channel && typeof BroadcastChannel !== 'undefined') {
    state.channel = new BroadcastChannel('anon-room-demo');
    state.channel.onmessage = (e) => {
      if (e.data?.type === 'message') renderMessage(e.data.msg);
      if (e.data?.type === 'typing') showTyping(e.data.username);
      if (e.data?.type === 'react') {
        const countsWrap = el.messages.querySelector(`[data-react-counts="${e.data.id}"]`);
        updateReactionCounts(countsWrap, e.data.id, e.data.reactions);
      }
    };
  }

  let localHistory = [];
  try { localHistory = JSON.parse(localStorage.getItem('anon_room_demo_history') || '[]'); } catch {}
  el.messages.innerHTML = '';
  if (el.emptyState) {
    el.messages.append(el.emptyState);
    el.emptyState.hidden = localHistory.length > 0;
  }
  localHistory.slice(-100).forEach(renderMessage);
}

async function joinRoom(forceNew = false) {
  try {
    const res = await fetch('/api/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: state.token, forceNew }),
    });
    if (!res.ok) throw new Error('No backend');
    const data = await res.json();
    state.localMode = false;
    state.token = data.token;
    state.username = data.username;
    state.color = data.color;
    sessionStorage.setItem('anon_chat_token', data.token);

    el.identityName.textContent = data.username;
    el.identityDot.style.background = data.color;
    el.onlineCount.textContent = String(data.online || 1);

    el.messages.innerHTML = '';
    if (el.emptyState) {
      el.messages.append(el.emptyState);
      el.emptyState.hidden = data.history.length > 0;
    }
    data.history.forEach(renderMessage);

    connectEvents();
  } catch {
    initLocalMode(forceNew);
  }
}

function connectEvents() {
  state.eventSource?.close();
  const es = new EventSource(`/api/events?token=${encodeURIComponent(state.token)}`);
  es.addEventListener('message', (event) => {
    renderMessage(JSON.parse(event.data));
  });
  es.addEventListener('online', (event) => {
    const data = JSON.parse(event.data);
    el.onlineCount.textContent = String(data.online || 1);
  });
  state.eventSource = es;
}

async function uploadBlob(blob, filename, mime, kind) {
  if (state.localMode) {
    const url = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(blob);
    });
    return { url, name: filename, size: blob.size, mime: mime || 'application/octet-stream', kind };
  }
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      'X-Token': state.token,
      'X-Filename': encodeURIComponent(filename),
      'X-Mime-Type': mime || 'application/octet-stream',
      'X-Kind': kind,
    },
    body: blob,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Upload failed');
  }
  return res.json();
}

function stageFile(file) {
  if (!file) return;
  const kind = inferKind(file);
  const maxByKind = {
    photo: 5 * 1024 * 1024,
    video: 50 * 1024 * 1024,
    voice: 10 * 1024 * 1024,
    file: 25 * 1024 * 1024,
  };
  const limit = maxByKind[kind] || 25 * 1024 * 1024;
  if (file.size > limit) {
    showToast(`Max ${kind} size is ${Math.round(limit / (1024 * 1024))} MB.`);
    return;
  }
  state.pendingAttachment = { file, kind };
  el.pendingKind.textContent = kind.toUpperCase();
  el.pendingName.textContent = file.name;
  el.pendingSize.textContent = formatBytes(file.size);
  el.pendingBar.hidden = false;
}

function clearStagedFile() {
  state.pendingAttachment = null;
  el.pendingBar.hidden = true;
  el.mediaInput.value = '';
  el.fileInput.value = '';
}

async function sendCurrentMessage(extraAttachment = null) {
  const text = el.msgInput.value.trim();
  const staged = state.pendingAttachment;
  if (!text && !staged && !extraAttachment) return;

  el.sendBtn.disabled = true;
  try {
    let attachment = extraAttachment;
    if (staged) {
      attachment = await uploadBlob(staged.file, staged.file.name, staged.file.type, staged.kind);
      clearStagedFile();
    }
    if (state.localMode) {
      const msg = {
        id: Math.random().toString(36).slice(2, 10),
        username: state.username,
        color: state.color,
        text,
        attachment: attachment || null,
        ts: Date.now(),
      };
      renderMessage(msg);
      try {
        const saved = JSON.parse(localStorage.getItem('anon_room_demo_history') || '[]');
        const next = [...saved, msg].slice(-100);
        localStorage.setItem('anon_room_demo_history', JSON.stringify(next));
      } catch {}
      state.channel?.postMessage({ type: 'message', msg });
    } else {
      const res = await fetch('/api/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: state.token, text, attachment }),
      });
      if (!res.ok) throw new Error('Failed to send message');
    }
    el.msgInput.value = '';
    el.msgInput.style.height = 'auto';
  } catch (err) {
    showToast(err.message || 'Could not send message');
  } finally {
    el.sendBtn.disabled = false;
  }
}

async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Voice recording is not supported in this browser.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
    state.recorder = recorder;
    state.recChunks = [];
    state.recCancelled = false;
    state.recStart = Date.now();

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) state.recChunks.push(e.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(state.recTimerId);
      el.recordingBar.hidden = true;
      if (state.recCancelled || state.recChunks.length === 0) return;

      const duration = formatDuration((Date.now() - state.recStart) / 1000);
      const blob = new Blob(state.recChunks, { type: recorder.mimeType || 'audio/webm' });
      const ext = blob.type.includes('mp4') ? 'm4a' : 'webm';
      try {
        const uploaded = await uploadBlob(blob, `voice-${Date.now()}.${ext}`, blob.type, 'voice');
        uploaded.duration = duration;
        await sendCurrentMessage(uploaded);
      } catch (err) {
        showToast(err.message || 'Voice upload failed');
      }
    };

    recorder.start();
    el.recordingBar.hidden = false;
    el.recTimer.textContent = '0:00';
    state.recTimerId = setInterval(() => {
      el.recTimer.textContent = formatDuration((Date.now() - state.recStart) / 1000);
    }, 250);
  } catch {
    showToast('Microphone permission denied.');
  }
}

el.composer.addEventListener('submit', (e) => {
  e.preventDefault();
  sendCurrentMessage();
});

el.msgInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendCurrentMessage();
  }
});

el.msgInput.addEventListener('input', () => {
  el.msgInput.style.height = 'auto';
  el.msgInput.style.height = `${Math.min(el.msgInput.scrollHeight, 130)}px`;
  if (el.msgInput.value.trim()) notifyTyping();
});

el.emojiBtn?.addEventListener('click', () => {
  el.emojiBar.hidden = !el.emojiBar.hidden;
});

el.emojiBar?.addEventListener('click', (e) => {
  const btn = e.target.closest('.emoji-pick');
  if (!btn) return;
  el.msgInput.value += btn.textContent;
  el.msgInput.focus();
  notifyTyping();
});

el.scrollBottomBtn?.addEventListener('click', () => {
  el.messages.scrollTop = el.messages.scrollHeight;
  el.scrollBottomBtn.hidden = true;
});

el.messages.addEventListener('scroll', () => {
  const nearBottom = el.messages.scrollHeight - el.messages.scrollTop - el.messages.clientHeight < 80;
  if (nearBottom) el.scrollBottomBtn.hidden = true;
});

el.msgInput.addEventListener('paste', (e) => {
  const file = [...(e.clipboardData?.files || [])][0];
  if (file) stageFile(file);
});

el.photoVideoBtn.addEventListener('click', () => el.mediaInput.click());
el.fileBtn.addEventListener('click', () => el.fileInput.click());
el.mediaInput.addEventListener('change', (e) => stageFile(e.target.files?.[0]));
el.fileInput.addEventListener('change', (e) => stageFile(e.target.files?.[0]));
el.clearPending.addEventListener('click', clearStagedFile);

el.voiceBtn.addEventListener('click', startVoiceRecording);
el.cancelRecBtn.addEventListener('click', () => {
  state.recCancelled = true;
  state.recorder?.stop();
});
el.stopRecBtn.addEventListener('click', () => {
  state.recCancelled = false;
  state.recorder?.stop();
});

el.newIdBtn.addEventListener('click', () => joinRoom(true));
el.lightboxClose.addEventListener('click', () => { el.lightbox.hidden = true; });
el.lightbox.addEventListener('click', (e) => {
  if (e.target === el.lightbox) el.lightbox.hidden = true;
});

el.dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  el.dropZone.classList.add('is-dragging');
});
el.dropZone.addEventListener('dragleave', () => {
  el.dropZone.classList.remove('is-dragging');
});
el.dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  el.dropZone.classList.remove('is-dragging');
  const file = e.dataTransfer?.files?.[0];
  if (file) stageFile(file);
});

joinRoom(false);
