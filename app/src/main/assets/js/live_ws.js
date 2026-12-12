// =========================================================================
      // WEBSOCKET & LIVE EVENTS
      // =========================================================================
      function handleIncomingLiveEvent(payload) {
        if (!payload) return;
        const eventType = payload.event || payload.type || '';
        const data = payload.data || payload;

        if (eventType === 'follow') {
          const user = data.uniqueId || data.nickname || data.username;
          if (user) grantFollowerBonus(user);
          return;
        }
        if (eventType === 'chat_roleta') {
          const user = data.uniqueId || data.nickname || data.username || 'espectador';
          enqueuePlayer(user, data.profilePictureUrl || data.avatar || '', { priority: false, isFollower: !!data.isFollower });
          return;
        }
        if (eventType === 'chat') {
          const text = (data.comment || data.message || '').toLowerCase();
          if (text.includes('roleta')) {
            const user = data.uniqueId || data.nickname || data.username || 'espectador';
            enqueuePlayer(user, data.profilePictureUrl || data.avatar || '', { priority: false, isFollower: !!data.isFollower });
          }
          return;
        }
        if (eventType === 'pvp_dino') {
          const user = data.uniqueId || data.nickname || data.username || 'espectador';
          queuePvpEvent(user);
          return;
        }
        if (eventType === 'gift' || data.giftName || data.gift_name) {
          const giftName = (data.giftName || data.gift_name || '').toLowerCase();
          const user = data.uniqueId || data.nickname || data.username || 'espectador';
          if (giftName.includes('dino')) {
            queuePvpEvent(user);
          }
          const filters = (config.giftFilter || '*').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
          const match = filters.includes('*') || filters.some(f => giftName.includes(f));
          if (match) {
            enqueuePlayer(user, data.profilePictureUrl || data.avatar || '', { priority: true, isFollower: !!data.isFollower });
          }
        }
      }

      function connectTikFinityWS(silent = false) {
        const url = document.getElementById('cfg-tikfinity-ws').value.trim();
        const statusEl = document.getElementById('ws-status-text');
        if (!url) { if (!silent) showToast('Cole a URL WebSocket.', 'error'); return; }
        if (wsReconnectTimer) { clearTimeout(wsReconnectTimer); wsReconnectTimer = null; }
        if (wsSocket) { try { wsSocket.close(); } catch (e) {} wsSocket = null; }
        statusEl.textContent = 'Conectando...';
        statusEl.className = 'font-bold text-amber-400';

        try {
          const fullUrl = config.tikfinityToken ? `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(config.tikfinityToken)}` : url;
          wsSocket = new WebSocket(fullUrl);
          wsSocket.onopen = () => {
            statusEl.textContent = 'Conectado (Live Ativa)';
            statusEl.className = 'font-bold text-emerald-400';
            if (!silent) showToast('Servidor Live conectado!', 'success');
          };
          wsSocket.onmessage = (evt) => { try { handleIncomingLiveEvent(JSON.parse(evt.data)); } catch (e) {} };
          wsSocket.onerror = () => { statusEl.textContent = 'Erro na conexão'; statusEl.className = 'font-bold text-rose-400'; };
          wsSocket.onclose = () => {
            statusEl.textContent = 'Reconectando em 5s...';
            statusEl.className = 'font-bold text-amber-400';
            if (config.tikfinityWs) wsReconnectTimer = setTimeout(() => connectTikFinityWS(true), 5000);
          };
        } catch (err) {
          statusEl.textContent = 'Bloqueado / Inválido';
          statusEl.className = 'font-bold text-rose-400';
        }
      }

      // =========================================================================
      // UI BINDINGS
      // =========================================================================
      function applyConfigToUI() {
        elWatermark.textContent = config.tiktokHandle || '@goeuntakata';
        document.getElementById('cfg-tiktok-handle').value = config.tiktokHandle || '@goeuntakata';
        document.getElementById('cfg-tikfinity-ws').value = config.tikfinityWs || '';
        document.getElementById('cfg-tikfinity-token').value = config.tikfinityToken || '';
        document.getElementById('cfg-gift-filter').value = config.giftFilter || 'Rose,Rosa';
        document.getElementById('obs-transparent-toggle').checked = !!config.obsTransparent;
        document.getElementById('autoplay-toggle').checked = !!config.autoPlay;
        document.getElementById('autodemo-toggle').checked = !!config.autoDemo;
        document.getElementById('speed-select').value = config.speed || 'fast';

        if (config.obsTransparent) {
          document.body.classList.add('obs-transparent');
          stage1080.classList.remove('stage-bg-dotted');
          stage1080.classList.add('stage-bg-transparent');
        } else {
          document.body.classList.remove('obs-transparent');
          stage1080.classList.add('stage-bg-dotted');
          stage1080.classList.remove('stage-bg-transparent');
        }
      }

      document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-btn').forEach(b => { b.className = 'tab-btn py-2.5 text-slate-400 hover:text-white'; });
          btn.className = 'tab-btn py-2.5 bg-purple-600/30 text-amber-300 border-b-2 border-amber-400';
          document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
          document.getElementById(`tab-${btn.dataset.tab}`).classList.remove('hidden');
        });
      });

      function togglePanel() { controlPanel.classList.toggle('collapsed'); setTimeout(resizeStage, 260); }
      document.getElementById('toggle-panel-btn').addEventListener('click', togglePanel);
      document.getElementById('close-panel-btn').addEventListener('click', togglePanel);
      function updateBgmBtnUI() {
        const btn = document.getElementById('bgm-toggle-btn');
        if (!btn) return;
        if (config.bgmMuted || SoundEngine.muted) {
          btn.textContent = '🔇 Mutada';
          btn.className = 'px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 font-black text-[11px] transition';
        } else {
          btn.textContent = '🎵 Tocando';
          btn.className = 'px-3 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white font-black text-[11px] transition';
        }
      }

      document.getElementById('mute-btn').addEventListener('click', (e) => {
        SoundEngine.muted = !SoundEngine.muted;
        e.currentTarget.textContent = SoundEngine.muted ? '🔇 Mudo' : '🔊 Som';
        if (SoundEngine.muted) {
          SoundEngine.updateBgmGain(0);
          SoundEngine.stopBgm();
        } else {
          SoundEngine.init();
          SoundEngine.updateBgmGain();
          if (!SoundEngine.bgmMuted) SoundEngine.startBgm();
        }
        updateBgmBtnUI();
      });

      const bgmBtn = document.getElementById('bgm-toggle-btn');
      if (bgmBtn) {
        bgmBtn.addEventListener('click', () => {
          const currentlyMuted = config.bgmMuted || SoundEngine.muted;
          if (currentlyMuted) {
            config.bgmMuted = false;
            SoundEngine.bgmMuted = false;
            SoundEngine.muted = false;
            const muteBtn = document.getElementById('mute-btn');
            if (muteBtn) muteBtn.textContent = '🔊 Som';
            safeSetStorage(STORAGE_CFG_KEY, config);
            SoundEngine.init();
            SoundEngine.updateBgmGain(0.72);
            SoundEngine.startBgm();
          } else {
            config.bgmMuted = true;
            SoundEngine.bgmMuted = true;
            safeSetStorage(STORAGE_CFG_KEY, config);
            SoundEngine.updateBgmGain(0);
            SoundEngine.stopBgm();
          }
          updateBgmBtnUI();
        });
      }

      const unlockAudio = () => {
        SoundEngine.bgmMuted = !!config.bgmMuted;
        SoundEngine.init();
        if (SoundEngine.ctx && SoundEngine.ctx.state === 'running') {
          if (!SoundEngine.bgmMuted && !SoundEngine.muted) SoundEngine.startBgm();
          window.removeEventListener('click', unlockAudio);
          window.removeEventListener('touchend', unlockAudio);
          window.removeEventListener('keydown', unlockAudio);
        }
      };
      window.addEventListener('click', unlockAudio);
      window.addEventListener('touchend', unlockAudio);
      window.addEventListener('keydown', unlockAudio);
      updateBgmBtnUI();

      document.getElementById('sim-rose-btn').addEventListener('click', () => {
        enqueuePlayer(DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)] + '_' + Math.floor(10 + Math.random() * 89), '', { priority: true });
      });
      document.getElementById('sim-chat-btn').addEventListener('click', () => {
        enqueuePlayer(DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)] + '_' + Math.floor(10 + Math.random() * 89), '', { priority: false });
      });
      document.getElementById('sim-follow-btn').addEventListener('click', () => {
        grantFollowerBonus(currentPlayer ? currentPlayer.username : (queue[0]?.username || '@yuzuki_kun'));
      });
      document.getElementById('sim-dino-btn')?.addEventListener('click', () => {
        queuePvpEvent('@espectador_vip');
      });
      document.getElementById('panel-clear-sss-btn')?.addEventListener('click', () => {
        sssHallOfFame = [];
        safeSetStorage(STORAGE_SSS_KEY, sssHallOfFame);
        renderSssHallOfFame();
        showToast('Fichas SSS limpas!', 'info');
      });
      document.getElementById('manual-add-btn').addEventListener('click', () => {
        const u = document.getElementById('manual-username').value;
        const av = document.getElementById('manual-avatar').value;
        if (!u.trim()) { showToast('Digite um @username!', 'error'); return; }
        enqueuePlayer(u, av, { priority: false });
        document.getElementById('manual-username').value = '';
        document.getElementById('manual-avatar').value = '';
      });

      document.getElementById('spin-btn').addEventListener('click', spinCurrentWheel);
      document.getElementById('next-wheel-btn').addEventListener('click', advanceStep);
      document.getElementById('skip-to-card-btn').addEventListener('click', skipToCharacterCard);
      document.getElementById('next-player-btn').addEventListener('click', pullNextPlayer);

      document.getElementById('autoplay-toggle').addEventListener('change', (e) => {
        config.autoPlay = e.target.checked; safeSetStorage(STORAGE_CFG_KEY, config);
        if (config.autoPlay && !isSpinning && !showingCard && currentPlayer) spinCurrentWheel();
      });
      document.getElementById('autodemo-toggle').addEventListener('change', (e) => {
        config.autoDemo = e.target.checked; safeSetStorage(STORAGE_CFG_KEY, config);
        if (config.autoDemo && !currentPlayer && queue.length === 0) pullNextPlayer();
      });
      document.getElementById('speed-select').addEventListener('change', (e) => {
        config.speed = e.target.value; safeSetStorage(STORAGE_CFG_KEY, config);
      });
      document.getElementById('obs-transparent-toggle').addEventListener('change', (e) => {
        config.obsTransparent = e.target.checked; safeSetStorage(STORAGE_CFG_KEY, config); applyConfigToUI();
      });

      function resetRanking() {
        top3Ranking = []; safeSetStorage(STORAGE_RANK_KEY, top3Ranking); renderTop3(); showToast('Ranking zerado!', 'info');
      }
      document.getElementById('reset-all-btn').addEventListener('click', resetRanking);
      document.getElementById('panel-reset-rank-btn').addEventListener('click', resetRanking);
      document.getElementById('clear-queue-btn').addEventListener('click', () => { queue = []; renderQueue(); });

      document.getElementById('save-tokens-btn').addEventListener('click', () => {
        config.tiktokHandle = document.getElementById('cfg-tiktok-handle').value.trim() || '@goeuntakata';
        config.tikfinityWs = document.getElementById('cfg-tikfinity-ws').value.trim();
        config.tikfinityToken = document.getElementById('cfg-tikfinity-token').value.trim();
        config.giftFilter = document.getElementById('cfg-gift-filter').value.trim() || 'Rose,Rosa';
        safeSetStorage(STORAGE_CFG_KEY, config); applyConfigToUI(); showToast('Configurações salvas!', 'success');
      });
      document.getElementById('connect-ws-btn').addEventListener('click', () => connectTikFinityWS(false));

      window.addEventListener('keydown', (e) => {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.code === 'Space') { e.preventDefault(); spinCurrentWheel(); }
        else if (e.key === 'n' || e.key === 'N') pullNextPlayer();
        else if (e.key === 'r' || e.key === 'R') resetRanking();
        else if (e.key === 'h' || e.key === 'H') togglePanel();
      });

      function checkUrlParams() {
        const params = new URLSearchParams(window.location.search);
        if (params.get('obs') === '1') { config.obsTransparent = true; controlPanel.classList.add('collapsed'); }
        const wsParam = params.get('ws');
        if (wsParam) config.tikfinityWs = wsParam;
        else if (window.location.protocol === 'http:' && window.location.hostname) {
          const isRemoteHost = window.location.hostname !== '127.0.0.1' && window.location.hostname !== 'localhost';
          const wsIsLocal = !config.tikfinityWs || config.tikfinityWs.startsWith('http') || config.tikfinityWs.includes('127.0.0.1') || config.tikfinityWs.includes('localhost');
          if (!config.tikfinityWs || config.tikfinityWs.startsWith('http') || (isRemoteHost && wsIsLocal)) {
            config.tikfinityWs = `ws://${window.location.hostname}:21213`;
          }
        }
        const u = params.get('user');
        if (u) enqueuePlayer(u, params.get('avatar') || '', { priority: false });
      }

      checkUrlParams();
      applyConfigToUI();
      renderTop3();
      renderSssHallOfFame();
      renderQueue();
      renderHeaderStep();
      if (config.tikfinityWs) connectTikFinityWS(true);
      resizeStage();
      setInterval(() => {
        if (!isSpinning && !showingCard) {
          ledTickPhase = (ledTickPhase + 1) % 2;
          drawWheel();
        }
      }, 450);
    
// ===== Painel: música e ficha SSS; tela em pé =====
document.getElementById('reset-all-btn').insertAdjacentHTML('beforebegin',
  '<button id="music-btn" class="w-full py-2 rounded-xl bg-white/10 text-xs font-bold"></button>' +
  '<button id="png-btn" class="w-full py-2 rounded-xl bg-white/10 text-xs font-bold"></button>');
const labelButtons = () => {
  document.getElementById('music-btn').textContent = Music.on ? '🎵 Música: ligada' : '🎵 Música: desligada';
  document.getElementById('png-btn').textContent = safeGetStorage('roleta_png', true) ? '🖼️ Salvar ficha SSS: sim' : '🖼️ Salvar ficha SSS: não';
};
document.getElementById('music-btn').onclick = () => { Music.on = !Music.on; safeSetStorage('roleta_music', Music.on); SoundEngine.init(); labelButtons(); };
document.getElementById('png-btn').onclick = () => { safeSetStorage('roleta_png', !safeGetStorage('roleta_png', true)); labelButtons(); };
labelButtons();
Music.start();
addEventListener('pointerdown', () => SoundEngine.init());
if (innerHeight > innerWidth) { document.getElementById('control-panel').classList.add('collapsed'); setTimeout(resizeStage, 300); }
