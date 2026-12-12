// =========================================================================
      // STATE
      // =========================================================================
      const DEMO_NAMES = ['@yuzuki_kun', '@kuro_sama', '@sakura_dark', '@ren_abismo', '@hinata_x', '@gojo_br'];
      let queue = [];
      let currentPlayer = null;
      let currentRouletteNum = 1;
      let visibleWheelItems = [];
      let isSpinning = false;
      let showingCard = false;
      let currentWheelAngle = 0;
      let spinAnimId = null;
      let autoTimers = [];
      let wsSocket = null;
      let wsReconnectTimer = null;
      const STORAGE_SSS_KEY = 'roleta_stats_sss_hall_v1';
      let sssHallOfFame = safeGetStorage(STORAGE_SSS_KEY, []);
      let pvpQueue = [];
      let activePvpMatch = null;
      let isPvpMode = false;

      function clearAutoTimers() { autoTimers.forEach(t => clearTimeout(t)); autoTimers = []; }
      function scheduleAuto(fn, ms) { const id = setTimeout(fn, ms); autoTimers.push(id); return id; }
      function getSpeedMultiplier() { return config.speed === 'turbo' ? 0.36 : config.speed === 'fast' ? 0.62 : 1.0; }

      // DOM
      const stage1080 = document.getElementById('stage-1080');
      const stageViewport = document.getElementById('stage-viewport');
      const controlPanel = document.getElementById('control-panel');
      const canvas = document.getElementById('roulette-canvas');
      const ctx = canvas.getContext('2d');

      const elWatermark = document.getElementById('watermark-handle');
      const elQueueCount = document.getElementById('queue-count-badge');
      const elStageQueue = document.getElementById('stage-queue-list');
      const elTop3List = document.getElementById('top3-list');
      const elActiveAvatar = document.getElementById('active-avatar');
      const elActiveBadgeIcon = document.getElementById('active-badge-icon');
      const elActiveUsername = document.getElementById('active-username');
      const elActiveBonusBadge = document.getElementById('active-bonus-badge');
      const elActiveVipBadge = document.getElementById('active-vip-badge');
      const elActiveMetaTag = document.getElementById('active-meta-tag');
      const elStepCounter = document.getElementById('step-counter');
      const elStepProgress = document.getElementById('step-progress-bar');
      const elCatSubtitle = document.getElementById('category-subtitle');
      const elCatTitle = document.getElementById('category-title');
      const elSubstepBadge = document.getElementById('substep-badge');
      const elTotalPower = document.getElementById('total-power-display');
      const elRankPreview = document.getElementById('current-rank-preview');
      const elFloatingLayer = document.getElementById('floating-power-layer');
      const elWheelContainer = document.getElementById('wheel-container');

      const elRarityBadge = document.getElementById('result-rarity-badge');
      const elBonusText = document.getElementById('result-bonus-text');
      const elResultMain = document.getElementById('result-main-text');
      const elResultLore = document.getElementById('result-lore-text');

      const elCardOverlay = document.getElementById('character-card-overlay');
      const elCardAvatar = document.getElementById('card-avatar');
      const elCardTitle = document.getElementById('card-title');
      const elCardUsername = document.getElementById('card-username');
      const elCardLineageTag = document.getElementById('card-lineage-tag');
      const elCardRank = document.getElementById('card-rank');
      const elCardPower = document.getElementById('card-power');
      const elCardBonusPill = document.getElementById('card-bonus-pill');
      const elCardStatsBars = document.getElementById('card-stats-bars');
      const elCardPowersList = document.getElementById('card-powers-list');
      const elCardConquests = document.getElementById('card-conquests');
      const elCardFooterHandle = document.getElementById('card-footer-handle');
      const elCardCountdown = document.getElementById('card-next-countdown');

      function resizeStage() {
        const vw = stageViewport.clientWidth;
        const vh = stageViewport.clientHeight;
        stage1080.style.transform = `scale(${Math.min(vw / 1080, vh / 1920)})`;
      }
      window.addEventListener('resize', resizeStage);

      function showToast(msg, type = 'info') {
        const box = document.getElementById('toast-container');
        const pill = document.createElement('div');
        const bg = type === 'error' ? 'bg-rose-700 border-rose-400' : type === 'success' ? 'bg-emerald-700 border-emerald-400' : 'bg-purple-800 border-purple-400';
        pill.className = `px-4 py-2 rounded-full border text-xs font-bold text-white shadow-xl mb-2 ${bg}`;
        pill.textContent = msg;
        box.appendChild(pill);
        setTimeout(() => pill.remove(), 2600);
      }

      function makeAvatarSvg(username) {
        const ch = (username.replace('@', '').charAt(0) || '?').toUpperCase();
        return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23e11d48'/%3E%3Cstop offset='100%25' stop-color='%239333ea'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='100' height='100' fill='url(%23g)'/%3E%3Ctext x='50' y='66' font-family='Arial' font-weight='bold' font-size='48' text-anchor='middle' fill='white'%3E${encodeURIComponent(ch)}%3C/text%3E%3C/svg%3E`;
      }

      // =========================================================================
      // PLAYER STATS CALCULATION
      // =========================================================================
      function getComputedStats(player) {
        if (!player) return { FOR: 0, RES: 0, VEL: 0, QI: 0, COM: 0, total: 0 };
        const res = {};
        let sum = 0;
        for (const k of ['FOR','RES','VEL','QI','COM']) {
          const val = Math.max(0, (player.base[k] || 0) + (player.bonus[k] || 0));
          res[k] = val;
          sum += val;
        }
        const total = player.multiplier === 2 ? sum * 2 : sum;
        return { ...res, total };
      }

      let prevStatsCache = { FOR: 0, RES: 0, VEL: 0, QI: 0, COM: 0, total: 0 };
      function updateLiveStatsUI() {
        const s = getComputedStats(currentPlayer);
        for (const k of ['FOR','RES','VEL','QI','COM']) {
          const numEl = document.getElementById(`live-stat-${k}`);
          numEl.textContent = s[k];
          if (s[k] !== prevStatsCache[k] && s[k] > 0) {
            const box = numEl.parentElement;
            box.classList.remove('animate-stat-pop');
            void box.offsetWidth;
            box.classList.add('animate-stat-pop');
          }
        }
        elTotalPower.textContent = s.total;
        if (s.total !== prevStatsCache.total && s.total > 0) {
          elTotalPower.classList.remove('animate-mythic-zoom');
          void elTotalPower.offsetWidth;
          elTotalPower.classList.add('animate-mythic-zoom');
        }
        prevStatsCache = { ...s };
        elRankPreview.textContent = `RANK ${getRankFromPower(s.total)}`;
      }

      // =========================================================================
      // WHEEL VISUALS (UP TO 10 READABLE SLICES)
      // =========================================================================
      function buildVisibleWheel(items, forcedWinner = null) {
        if (items.length <= 10) return items;
        const pool = [...items];
        const picked = [];
        if (forcedWinner) picked.push(forcedWinner);
        while (picked.length < 10 && pool.length > 0) {
          const idx = Math.floor(Math.random() * pool.length);
          const candidate = pool.splice(idx, 1)[0];
          if (!picked.includes(candidate)) picked.push(candidate);
        }
        // Shuffle slightly
        for (let i = picked.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [picked[i], picked[j]] = [picked[j], picked[i]];
        }
        return picked;
      }

      let ledTickPhase = 0;
      function drawWheel() {
        const items = visibleWheelItems.length ? visibleWheelItems : ROULETTES[1].items;
        const n = items.length;
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const outerRadius = cx - 4;
        const radius = cx - 26;
        const sliceAngle = (Math.PI * 2) / n;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Outer metallic rim
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#120a1f';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.stroke();

        items.forEach((item, i) => {
          const start = currentWheelAngle + i * sliceAngle;
          const end = start + sliceAngle;
          const col = RARITY_COLOR[item.rarity] || '#64748b';

          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, start, end);
          ctx.closePath();

          const grad = ctx.createRadialGradient(cx, cy, 85, cx, cy, radius);
          grad.addColorStop(0, '#0f091a');
          grad.addColorStop(0.58, i % 2 === 0 ? '#1b102c' : '#260d20');
          grad.addColorStop(0.88, col);
          grad.addColorStop(1, col);
          ctx.fillStyle = grad;
          ctx.fill();

          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.stroke();

          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(start + sliceAngle / 2);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#ffffff';
          ctx.font = n <= 4 ? '900 40px Inter, sans-serif' : '900 31px Inter, sans-serif';
          ctx.shadowColor = 'rgba(0,0,0,0.98)';
          
          const txt = item.label.length > 15 ? item.label.slice(0, 14) + '…' : item.label;
          ctx.fillText(txt, radius - 20, 11);
          ctx.restore();
        });

        // Inner golden ring separator
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.7)';
        ctx.stroke();

        // 24 Chaser LED Pins around outer rim
        const pinCount = 24;
        const pinR = (outerRadius + radius) / 2;
        for (let p = 0; p < pinCount; p++) {
          const ang = (p / pinCount) * Math.PI * 2;
          const px = cx + Math.cos(ang) * pinR;
          const py = cy + Math.sin(ang) * pinR;
          const lit = ((p + ledTickPhase) % 2) === 0;
          ctx.beginPath();
          ctx.arc(px, py, lit ? 5.5 : 4, 0, Math.PI * 2);
          ctx.fillStyle = lit ? '#fde047' : '#f43f5e';
          if (lit) {
            ctx.shadowColor = '#fde047';
            
          } else {
            
          }
          ctx.fill();
          
        }
      }

      // =========================================================================
      // TOP 3 & QUEUE RENDERING
      // =========================================================================
      function renderTop3(highlightUser = null) {
        elTop3List.innerHTML = '';
        const panelRank = document.getElementById('panel-rank-list');
        panelRank.innerHTML = '';

        top3Ranking.slice(0, 3).forEach((entry, idx) => {
          const isNew = highlightUser && entry.username === highlightUser;
          const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : '🥉';
          const border = idx === 0 ? 'border-amber-400/80 bg-amber-500/15' : 'border-white/15 bg-white/5';

          const row = document.createElement('div');
          row.className = `flex items-center justify-between px-3 py-1.5 rounded-2xl border ${border} ${isNew ? 'animate-rank-up' : ''}`;
          row.innerHTML = `
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-3xl">${medal}</span>
              <div class="truncate">
                <div class="text-2xl font-black text-white truncate">${entry.username}</div>
                <div class="text-sm font-bold text-purple-300 truncate">${entry.title || 'Guerreiro'}</div>
              </div>
            </div>
            <div class="text-right pl-2 shrink-0">
              <div class="text-3xl font-black text-amber-400 leading-none">${entry.power}</div>
              <div class="text-sm font-black text-rose-300">RANK ${entry.rank}</div>
            </div>
          `;
          elTop3List.appendChild(row);

          const pRow = document.createElement('div');
          pRow.className = 'flex items-center justify-between p-2 rounded-lg bg-white/5';
          pRow.innerHTML = `<span>${medal} <strong>${entry.username}</strong></span><span class="text-amber-400 font-bold">${entry.power} (${entry.rank})</span>`;
          panelRank.appendChild(pRow);
        });
      }

      function renderSssHallOfFame() {
        const box = document.getElementById('panel-sss-list');
        if (!box) return;
        box.innerHTML = '';
        if (!sssHallOfFame.length) {
          box.innerHTML = '<div class="text-slate-500 italic">Nenhuma ficha Rank SSS salva ainda.</div>';
          return;
        }
        sssHallOfFame.forEach((entry, idx) => {
          const row = document.createElement('div');
          row.className = 'flex items-center justify-between gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-400/30';
          row.innerHTML = `
            <div class="min-w-0">
              <div class="font-black text-amber-300 truncate">👑 ${entry.username}</div>
              <div class="text-[11px] text-slate-300 truncate">${entry.power} PWR • ${entry.title || entry.race || 'SSS'}</div>
            </div>
            <button data-sss-idx="${idx}" class="sss-dl-btn shrink-0 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-[11px]">📥 Baixar</button>
          `;
          box.appendChild(row);
        });
        box.querySelectorAll('.sss-dl-btn').forEach(btn => {
          btn.addEventListener('click', () => {
            const entry = sssHallOfFame[Number(btn.dataset.sssIdx)];
            if (entry && entry.playerSnapshot && entry.statsSnapshot) {
              saveSssCard(entry.playerSnapshot, entry.statsSnapshot);
              showToast(`📥 Baixando ficha SSS de ${entry.username}!`, 'success');
            }
          });
        });
      }

      function renderQueue() {
        elQueueCount.textContent = `${queue.length} esperando`;
        elStageQueue.innerHTML = '';
        const panelQueue = document.getElementById('panel-queue-list');
        panelQueue.innerHTML = '';

        if (queue.length === 0) {
          elStageQueue.innerHTML = '<div class="col-span-2 text-slate-400 text-lg italic flex items-center justify-center">Digite "roleta" no chat ou mande 🌹 para furar a fila!</div>';
          panelQueue.innerHTML = '<div class="text-slate-500 italic">Fila vazia</div>';
          return;
        }

        queue.slice(0, 4).forEach((p, idx) => {
          const item = document.createElement('div');
          const vipCls = p.priority ? 'bg-rose-950/60 border border-rose-500/45' : 'bg-white/5 border border-white/10';
          item.className = `flex items-center justify-between px-3 py-2 rounded-2xl ${vipCls}`;
          const tags = [
            p.priority ? '<span class="px-2 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white">🌹 VIP</span>' : '',
            p.multiplier === 2 ? '<span class="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-600 text-white">2x</span>' : ''
          ].join(' ');
          item.innerHTML = `<span class="truncate text-white font-bold">${idx + 1}. ${p.username}</span><span class="flex items-center gap-1 shrink-0">${tags}</span>`;
          elStageQueue.appendChild(item);
        });

        queue.forEach((p, idx) => {
          const pItem = document.createElement('div');
          pItem.className = 'flex items-center justify-between bg-white/5 px-2.5 py-1.5 rounded-lg';
          pItem.innerHTML = `<span class="truncate">${idx + 1}. ${p.username}</span><span>${p.priority ? '🌹' : '💬'} ${p.multiplier === 2 ? '⚡2x' : ''}</span>`;
          panelQueue.appendChild(pItem);
        });
      }

      function renderHeaderStep() {
        const r = getRouletteConfig(currentRouletteNum);
        const stepNum = (currentRouletteNum === '17_UNI' || currentRouletteNum === '17_CHAR') ? 17 : (currentRouletteNum === '9_WEAPON' ? 9 : (Number(currentRouletteNum) || 1));
        elStepProgress.style.width = `${(stepNum / 21) * 100}%`;

        if (currentRouletteNum === 'PVP_DUEL') {
          elStepCounter.textContent = '⚔️ PVP';
          elCatSubtitle.textContent = 'DUELO DE TOP RANKS (DINO 10🪙)';
          elCatTitle.textContent = activePvpMatch ? `${activePvpMatch.f1.username} VS ${activePvpMatch.f2.username}` : 'DUELO PVP';
        } else if (currentRouletteNum === '9_WEAPON') {
          elStepCounter.textContent = 'R9 • ARMA';
          elCatSubtitle.textContent = 'ARSENAL DO PERSONAGEM';
          elCatTitle.textContent = 'QUAL É A SUA ARMA?';
        } else if (currentRouletteNum === '17_UNI') {
          elStepCounter.textContent = 'R17 • UNI';
          elCatSubtitle.textContent = 'ALIANÇA • ESCOLHA O UNIVERSO';
          elCatTitle.textContent = 'QUAL UNIVERSO?';
        } else if (currentRouletteNum === '17_CHAR') {
          const uni = currentPlayer?.pendingAllyUniverse || 'Naruto';
          elStepCounter.textContent = 'R17 • ALIADO';
          elCatSubtitle.textContent = `UNIVERSO: ${uni.toUpperCase()}`;
          elCatTitle.textContent = 'COM QUEM VOCÊ SE ALIA?';
        } else if (currentRouletteNum === '19_UNI') {
          elStepCounter.textContent = 'R19 • INVASÃO';
          elCatSubtitle.textContent = 'ESCOLHA O UNIVERSO PARA INVADIR';
          elCatTitle.textContent = 'QUAL UNIVERSO INVADIR?';
        } else if (currentRouletteNum === '20_CHAR') {
          const uni = currentPlayer?.pendingFightUniverse || 'Naruto';
          elStepCounter.textContent = 'R20 • INIMIGO';
          elCatSubtitle.textContent = `INVASÃO: ${uni.toUpperCase()}`;
          elCatTitle.textContent = 'QUEM VOCÊ VAI ENFRENTAR?';
        } else {
          elStepCounter.textContent = `R${currentRouletteNum} / 21`;
          elCatSubtitle.textContent = `ROLETA ${currentRouletteNum} DE 21`;
          elCatTitle.textContent = r.name.toUpperCase();
        }

        if (currentPlayer && currentRouletteNum === 8 && currentPlayer.powersLeft > 0) {
          elSubstepBadge.textContent = `⚡ Poder ${currentPlayer.powersRolled + 1} de ${currentPlayer.powersTotal}`;
        } else if (currentPlayer && currentRouletteNum === 16 && currentPlayer.journeyRounds > 0) {
          elSubstepBadge.textContent = `🌀 Jornada • Turno ${currentPlayer.journeyRounds + 1}`;
        } else if (currentPlayer && currentRouletteNum === 21 && currentPlayer.pendingFight) {
          const pf = currentPlayer.pendingFight;
          elSubstepBadge.textContent = `⚔️ ${pf.winChance}% vitória (${pf.myEffective} vs ${pf.oppPower})`;
        } else {
          elSubstepBadge.textContent = '';
        }
        visibleWheelItems = buildVisibleWheel(r.items);
        drawWheel();
        updateLiveStatsUI();
      }

      function spawnFloatingText(txt) {
        const el = document.createElement('div');
        el.className = 'absolute left-1/2 top-1/2 text-5xl font-black text-amber-300 drop-shadow-[0_0_20px_rgba(251,191,36,0.95)] animate-power-float whitespace-nowrap';
        el.textContent = txt;
        elFloatingLayer.appendChild(el);
        setTimeout(() => el.remove(), 1300);
      }

      function pickWeightedItem(items, forceWeighted = false) {
        if (!forceWeighted) {
          return items[Math.floor(Math.random() * items.length)];
        }
        const weights = items.map(it => it.customWeight ?? RARITY_WEIGHT[it.rarity] ?? 20);
        const totalW = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * totalW;
        for (let i = 0; i < items.length; i++) {
          r -= weights[i];
          if (r <= 0) return items[i];
        }
        return items[0];
      }

      function normalizeHandle(username) {
        let clean = (username || '').trim();
        if (!clean) return '';
        if (!clean.startsWith('@')) clean = '@' + clean;
        return clean;
      }

      function grantFollowerBonus(username) {
        const clean = normalizeHandle(username);
        if (!clean) return;
        followersSet.add(clean.toLowerCase());
        safeSetStorage(STORAGE_FOLLOWERS_KEY, Array.from(followersSet));
        if (currentPlayer && currentPlayer.username.toLowerCase() === clean.toLowerCase()) {
          currentPlayer.multiplier = 2;
          elActiveBonusBadge.classList.remove('hidden');
          updateLiveStatsUI();
        }
        queue.forEach(p => { if (p.username.toLowerCase() === clean.toLowerCase()) p.multiplier = 2; });
        renderQueue();
        showToast(`➕ ${clean} ganhou BÔNUS 2x!`, 'success');
      }

      function enqueuePlayer(username, avatarUrl = '', options = {}) {
        const clean = normalizeHandle(username);
        if (!clean) return;
        const priority = !!options.priority;
        const isFollower = !!options.isFollower || followersSet.has(clean.toLowerCase());
        if (isFollower) followersSet.add(clean.toLowerCase());

        const existingIdx = queue.findIndex(p => p.username.toLowerCase() === clean.toLowerCase());
        if (existingIdx !== -1) {
          const existing = queue[existingIdx];
          if (isFollower) existing.multiplier = 2;
          if (avatarUrl) existing.avatar = avatarUrl;
          if (priority && !existing.priority) {
            existing.priority = true;
            queue.splice(existingIdx, 1);
            const firstNonVip = queue.findIndex(p => !p.priority);
            if (firstNonVip === -1) queue.push(existing);
            else queue.splice(firstNonVip, 0, existing);
            renderQueue();
            showToast(`🌹 ${clean} furou a fila!`, 'success');
          }
          return;
        }

        if (!priority && currentPlayer && currentPlayer.username.toLowerCase() === clean.toLowerCase()) return;

        const player = {
          username: clean,
          avatar: avatarUrl || makeAvatarSvg(clean),
          priority,
          multiplier: isFollower ? 2 : 1,
          base: st(),
          bonus: st(),
          powers: [],
          powersLeft: 0,
          powersRolled: 0,
          powersTotal: 0,
          winComPending: 0,
          journeyRounds: 0,
          pendingAllyUniverse: '',
          pendingFight: null,
          extraTrainComCheck: false,
          meta: {
            born: true, race: 'Humano', age: '—', size: '—', title: 'Nenhum',
            weapon: '—', alignment: '—', allies: [], trains: [], gf: false,
            opponentsCount: 1, opponentTier: '', fightsWon: 0, outcome: 'Em andamento'
          }
        };

        if (priority) {
          const firstNonVip = queue.findIndex(p => !p.priority);
          if (firstNonVip === -1) queue.push(player);
          else queue.splice(firstNonVip, 0, player);
          showToast(`🌹 ${clean} entrou no topo VIP!`, 'success');
        } else {
          queue.push(player);
          showToast(`💬 ${clean} entrou na fila!`, 'info');
        }
        renderQueue();
        if (!currentPlayer && config.autoPlay) pullNextPlayer();
      }

      function queuePvpEvent(senderName = '@espectador') {
        const cleanSender = normalizeHandle(senderName) || '@espectador';
        pvpQueue.push({ sender: cleanSender });
        showToast(`🦖 ${cleanSender} mandou Dino! PvP Top Ranks ativado!`, 'success');
        if (!isSpinning && !showingCard && !currentPlayer && !isPvpMode) {
          startPvpMatch(pvpQueue.shift());
        }
      }

      function startPvpMatch(triggerInfo) {
        clearAutoTimers();
        if (spinAnimId) cancelAnimationFrame(spinAnimId);
        isSpinning = false;
        showingCard = false;
        elCardOverlay.classList.add('hidden');
        elCardOverlay.classList.remove('flex');

        const pool = [...top3Ranking];
        if (pool.length < 2) {
          pool.push({ username: '@desafiante_x', power: 85, rank: 'S', title: 'Desafiante', avatar: '' });
        }
        if (pool.length < 2) {
          pool.push({ username: '@guerreiro_z', power: 78, rank: 'A', title: 'Guerreiro', avatar: '' });
        }
        const idx1 = Math.floor(Math.random() * pool.length);
        let idx2 = Math.floor(Math.random() * pool.length);
        if (idx2 === idx1) idx2 = (idx1 + 1) % pool.length;
        const f1 = pool[idx1];
        const f2 = pool[idx2];

        isPvpMode = true;
        currentPlayer = null;
        activePvpMatch = { f1, f2, sender: triggerInfo?.sender || '@live' };
        currentRouletteNum = 'PVP_DUEL';

        elActiveUsername.textContent = `${f1.username} VS ${f2.username}`;
        elActiveAvatar.src = f1.avatar || makeAvatarSvg(f1.username);
        elActiveMetaTag.textContent = `🦖 Dino PvP • Enviado por ${activePvpMatch.sender}`;
        elActiveBonusBadge.classList.add('hidden');
        elActiveVipBadge.classList.remove('hidden');
        elActiveBadgeIcon.textContent = '⚔️';

        elRarityBadge.className = 'px-4 py-1 rounded-full border text-lg font-black uppercase tracking-wider rarity-Mítico';
        elRarityBadge.textContent = 'PVP TOP RANKS';
        elBonusText.textContent = `${f1.power} vs ${f2.power}`;
        elResultMain.textContent = `${f1.username} VS ${f2.username}`;
        elResultLore.textContent = 'Girando a roleta de PvP dos Top Ranks!';
        renderHeaderStep();

        if (config.autoPlay) {
          scheduleAuto(() => spinCurrentWheel(), 700 * getSpeedMultiplier());
        }
      }

      function pullNextPlayer() {
        clearAutoTimers();
        if (spinAnimId) cancelAnimationFrame(spinAnimId);
        isSpinning = false;
        showingCard = false;
        isPvpMode = false;
        activePvpMatch = null;
        elCardOverlay.classList.add('hidden');
        elCardOverlay.classList.remove('flex');

        if (pvpQueue.length > 0) {
          startPvpMatch(pvpQueue.shift());
          return;
        }

        if (queue.length === 0) {
          currentPlayer = null;
          currentRouletteNum = 1;
          elActiveUsername.textContent = '@aguardando';
          elActiveAvatar.src = makeAvatarSvg('?');
          elActiveMetaTag.textContent = 'Pronto';
          elActiveBonusBadge.classList.add('hidden');
          elActiveVipBadge.classList.add('hidden');
          elActiveBadgeIcon.textContent = '🎮';
          renderHeaderStep();
          if (config.autoPlay && config.autoDemo) {
            const randName = DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)];
            scheduleAuto(() => enqueuePlayer(randName, '', { priority: false }), 1500);
          }
          return;
        }

        currentPlayer = queue.shift();
        renderQueue();
        currentRouletteNum = 1;

        elActiveUsername.textContent = currentPlayer.username;
        elActiveAvatar.src = currentPlayer.avatar;
        elActiveAvatar.onerror = () => { elActiveAvatar.src = makeAvatarSvg(currentPlayer.username); };
        elActiveMetaTag.textContent = 'Iniciando jornada...';

        if (currentPlayer.multiplier === 2) elActiveBonusBadge.classList.remove('hidden');
        else elActiveBonusBadge.classList.add('hidden');

        if (currentPlayer.priority) {
          elActiveVipBadge.classList.remove('hidden');
          elActiveBadgeIcon.textContent = '🌹';
        } else {
          elActiveVipBadge.classList.add('hidden');
          elActiveBadgeIcon.textContent = '💬';
        }

        elRarityBadge.className = 'px-4 py-1 rounded-full border text-lg font-black uppercase tracking-wider rarity-Comum';
        elRarityBadge.textContent = 'INICIANDO...';
        elBonusText.textContent = '—';
        elResultMain.textContent = `${currentPlayer.username} entrou!`;
        elResultLore.textContent = 'Girando Roleta 1: Você nasce?';
        renderHeaderStep();

        if (config.autoPlay) {
          scheduleAuto(() => spinCurrentWheel(), 650 * getSpeedMultiplier());
        }
      }

      // =========================================================================
      // SPIN & BRANCHING ENGINE (ALL 21 ROULETTES)
      // =========================================================================
      function spinCurrentWheel() {
        if (isSpinning || showingCard) return;
        if (!currentPlayer && !isPvpMode) {
          if (pvpQueue.length > 0) { startPvpMatch(pvpQueue.shift()); return; }
          if (queue.length > 0) { pullNextPlayer(); return; }
          const randName = DEMO_NAMES[Math.floor(Math.random() * DEMO_NAMES.length)];
          enqueuePlayer(randName, '', { priority: false });
          return;
        }

        isSpinning = true;
        const r = getRouletteConfig(currentRouletteNum);
        const chosen = pickWeightedItem(r.items, currentRouletteNum === 21);
        visibleWheelItems = buildVisibleWheel(r.items, chosen);
        const chosenIdx = visibleWheelItems.indexOf(chosen);

        const n = visibleWheelItems.length;
        const sliceAngle = (Math.PI * 2) / n;
        const targetMid = -Math.PI / 2 - (chosenIdx + 0.5) * sliceAngle;
        const extraSpins = (4 + Math.floor(Math.random() * 2)) * Math.PI * 2;
        const startAngle = currentWheelAngle;
        const deltaAngle = ((targetMid - startAngle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) + extraSpins;

        const duration = 2000 * getSpeedMultiplier();
        const startTime = performance.now();
        let lastSliceTick = -1;

        function animate(now) {
          const elapsed = now - startTime;
          const t = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - t, 4);
          currentWheelAngle = startAngle + deltaAngle * eased;
          drawWheel();

          const currentSlice = Math.floor(((currentWheelAngle % (Math.PI * 2)) + Math.PI * 2) / sliceAngle);
          if (currentSlice !== lastSliceTick) {
            lastSliceTick = currentSlice;
            ledTickPhase = (ledTickPhase + 1) % 2;
            const ptr = document.getElementById('wheel-pointer');
            if (ptr) {
              ptr.classList.add('pointer-flick');
              setTimeout(() => ptr.classList.remove('pointer-flick'), 55);
            }
            SoundEngine.playTick(620 + (1 - t) * 280);
          }

          if (t < 1) {
            spinAnimId = requestAnimationFrame(animate);
          } else {
            isSpinning = false;
            onWheelLanded(currentRouletteNum, chosen);
          }
        }
        spinAnimId = requestAnimationFrame(animate);
      }

      function applyBonus(bonusObj) {
        if (!bonusObj || !currentPlayer) return;
        for (const k of ['FOR','RES','VEL','QI','COM']) {
          currentPlayer.bonus[k] += (bonusObj[k] || 0);
        }
      }

      function addWeakestStatBonus(amount) {
        const s = getComputedStats(currentPlayer);
        let minKey = 'FOR';
        for (const k of ['RES','VEL','QI','COM']) {
          if (s[k] < s[minKey]) minKey = k;
        }
        currentPlayer.bonus[minKey] += amount;
        return minKey;
      }

      function onWheelLanded(num, chosen) {
        let nextNum = num + 1;
        let bonusDisplay = formatBonus(chosen.bonus);
        let loreDisplay = '';

        // Apply stat bonus if present
        if (chosen.bonus) applyBonus(chosen.bonus);

        const cfg = ROULETTES[num];
        // Apply Base stat (11-15)
        if (cfg && cfg.statKey) {
          const sk = cfg.statKey;
          if (currentPlayer.extraTrainComCheck && sk === 'COM') {
            currentPlayer.base.COM = Math.max(currentPlayer.base.COM, chosen.baseVal);
            currentPlayer.extraTrainComCheck = false;
            bonusDisplay = `COM Base: ${currentPlayer.base.COM}`;
            nextNum = 16;
          } else {
            currentPlayer.base[sk] = chosen.baseVal;
            bonusDisplay = `${sk} Base = ${chosen.baseVal}`;
          }
        }

        // Specific Roulette Rules
        if (num === 1) {
          if (chosen.label === 'Não') {
            currentPlayer.meta.born = false;
            currentPlayer.meta.outcome = 'Não nasceu (Fim da run)';
            loreDisplay = 'Personagem não existe! Fim da run.';
            nextNum = 'END';
          } else {
            loreDisplay = 'Nasceu! Vamos definir sua Raça.';
          }
        } else if (num === 2) {
          currentPlayer.meta.race = chosen.label;
          loreDisplay = `Raça definida: ${chosen.label}.`;
        } else if (num === 3) {
          currentPlayer.meta.age = chosen.label;
        } else if (num === 4) {
          currentPlayer.meta.size = chosen.label;
        } else if (num === 5) {
          currentPlayer.meta.title = chosen.label;
        } else if (num === 6) {
          if (chosen.label.startsWith('Não')) {
            loreDisplay = 'Sem poderes! Ganhou +3 COM para compensar.';
            nextNum = 9; // Pula 7 e 8
          } else {
            loreDisplay = 'Tem poderes! Vamos sortear quantos.';
          }
        } else if (num === 7) {
          if (chosen.count === 'ALL') {
            const mythics = POWERS.filter(p => p.rarity === 'Mítico');
            const picked = [];
            for (let i = 0; i < 3; i++) {
              const m = mythics[Math.floor(Math.random() * mythics.length)];
              picked.push(m);
              applyBonus(m.bonus);
              currentPlayer.powers.push(m.label);
            }
            bonusDisplay = '3 Poderes Míticos!';
            loreDisplay = picked.map(p => p.label).join(', ');
            nextNum = 9;
          } else {
            currentPlayer.powersLeft = chosen.count;
            currentPlayer.powersTotal = chosen.count;
            currentPlayer.powersRolled = 0;
            loreDisplay = `Vai girar a roleta de poderes ${chosen.count}x!`;
            nextNum = 8;
          }
        } else if (num === 8) {
          currentPlayer.powers.push(chosen.label);
          currentPlayer.powersRolled++;
          currentPlayer.powersLeft--;
          if (currentPlayer.powersLeft > 0) {
            nextNum = 8;
            loreDisplay = `Faltam ${currentPlayer.powersLeft} poderes!`;
          } else if (currentPlayer.extraPowerFrom16) {
            currentPlayer.extraPowerFrom16 = false;
            nextNum = 16;
            loreDisplay = 'Novo poder conquistado! Voltando para a jornada.';
          } else {
            nextNum = 9;
          }
        } else if (num === 9) {
          if (chosen.label === 'Sim') {
            loreDisplay = 'Tem arma! Vamos sortear qual é...';
            nextNum = '9_WEAPON';
          } else {
            currentPlayer.meta.weapon = 'Mãos Nuas';
            loreDisplay = 'Sem arma! Ganhou +1 FOR, +1 COM.';
            nextNum = 10;
          }
        } else if (num === '9_WEAPON') {
          currentPlayer.meta.weapon = `${chosen.label} (${chosen.rarity})`;
          loreDisplay = `Arma equipada: ${chosen.label}!`;
          nextNum = 10;
        } else if (num === 10) {
          currentPlayer.meta.alignment = chosen.label;
        } else if (num === 16) {
          currentPlayer.journeyRounds++;
          if (chosen.action === 'train') {
            nextNum = 18;
            loreDisplay = 'Vai treinar um atributo!';
          } else if (chosen.action === 'fight') {
            nextNum = '19_UNI';
            loreDisplay = 'Vai invadir um universo! Escolhendo qual...';
          } else if (chosen.action === 'ally') {
            const wk = addWeakestStatBonus(2);
            bonusDisplay = `+2 ${wk}`;
            loreDisplay = `+2 em ${wk}! Escolhendo o universo do aliado...`;
            nextNum = '17_UNI';
          } else if (chosen.action === 'gf') {
            currentPlayer.meta.gf = true;
            loreDisplay = 'Namorada deu +2 RES, +1 QI! Voltando para a jornada.';
            nextNum = 16;
          } else if (chosen.action === 'more_power') {
            currentPlayer.powersLeft = 1;
            currentPlayer.powersTotal = 1;
            currentPlayer.powersRolled = 0;
            currentPlayer.extraPowerFrom16 = true;
            nextNum = 8;
            loreDisplay = 'Vai ganhar +1 novo poder!';
          } else if (chosen.action === 'retire') {
            currentPlayer.meta.outcome = 'Aposentou-se em paz!';
            loreDisplay = 'Aposentou! Calculando Rank Final.';
            nextNum = 'END';
          }
        } else if (num === '17_UNI') {
          currentPlayer.pendingAllyUniverse = chosen.label;
          loreDisplay = `Universo ${chosen.label}! Girando aliado...`;
          nextNum = '17_CHAR';
        } else if (num === '17_CHAR') {
          const allyFull = `${chosen.label} (${currentPlayer.pendingAllyUniverse})`;
          currentPlayer.meta.allies.push(allyFull);
          loreDisplay = `Aliou-se a ${allyFull}! Voltando para a jornada.`;
          nextNum = 16;
        } else if (num === 18) {
          currentPlayer.meta.trains.push(chosen.label);
          if (chosen.trainKey === 'COM') {
            currentPlayer.extraTrainComCheck = true;
            loreDisplay = '+2 COM! Girando Combate (R15) de novo...';
            nextNum = 15;
          } else {
            loreDisplay = `Treinou ${chosen.label} (+3 ${chosen.trainKey})! Voltando para a jornada.`;
            nextNum = 16;
          }
        } else if (num === '19_UNI') {
          currentPlayer.pendingFightUniverse = chosen.label;
          loreDisplay = `Invadindo ${chosen.label}! Sorteando oponente...`;
          nextNum = '20_CHAR';
        } else if (num === '20_CHAR') {
          const uni = currentPlayer.pendingFightUniverse || 'Naruto';
          const oppPower = chosen.power || 70;
          const myStats = getComputedStats(currentPlayer);
          const powersBonus = (currentPlayer.powers?.length || 0) * 2;
          const myEffective = myStats.total + powersBonus;
          const diff = myEffective - oppPower;
          const winChance = Math.max(8, Math.min(94, Math.round(50 + diff * 1.35)));
          currentPlayer.meta.opponentTier = `${chosen.label} (${uni})`;
          currentPlayer.pendingFight = {
            oppTier: `${chosen.label} (${uni})`,
            oppPower,
            myPower: myStats.total,
            myEffective,
            winChance
          };
          loreDisplay = `${myEffective} Poder+Poderes vs ${chosen.label} (${oppPower}) → ${winChance}% chance!`;
          nextNum = 21;
        } else if (num === 'PVP_DUEL') {
          const winner = chosen.winner;
          const loser = activePvpMatch && winner.username === activePvpMatch.f1.username ? activePvpMatch.f2 : activePvpMatch?.f1;
          bonusDisplay = `🏆 ${winner.power} PWR`;
          loreDisplay = `🏆 ${winner.username} venceu ${loser ? loser.username : 'o duelo'} no PvP!`;
          showToast(`⚔️ ${winner.username} VENCEU O PVP!`, 'success');
          if (typeof confetti === 'function') {
            confetti({ particleCount: 120, spread: 90, origin: { y: 0.45 } });
          }
          nextNum = 'PVP_END';
        } else if (num === 21) {
          const fight = currentPlayer.pendingFight;
          currentPlayer.pendingFight = null;
          if (chosen.outcome === 'win') {
            if (currentPlayer.winComPending > 0) {
              currentPlayer.bonus.COM += currentPlayer.winComPending;
              bonusDisplay = `+3 Todos • +${currentPlayer.winComPending} COM`;
            }
            currentPlayer.winComPending = 0;
            currentPlayer.meta.fightsWon++;
            currentPlayer.meta.outcome = `Venceu ${fight?.oppTier || 'o duelo'}`;
            loreDisplay = 'Vitória! Voltando para a jornada.';
            nextNum = 16;
          } else if (chosen.outcome === 'die') {
            currentPlayer.winComPending = 0;
            currentPlayer.meta.outcome = `Morreu em combate (${fight?.oppTier || 'Duelo'})`;
            loreDisplay = 'Morreu em batalha! Fim da run.';
            nextNum = 'END';
          } else {
            currentPlayer.winComPending = 0;
            const resNow = getComputedStats(currentPlayer).RES;
            if (resNow <= 0) {
              currentPlayer.meta.outcome = 'Morreu por falta de Resistência!';
              loreDisplay = 'Resistência zerou! Morreu em batalha.';
              nextNum = 'END';
            } else {
              loreDisplay = 'Sobreviveu ferido (-1 FOR, -2 RES)! Voltando para a jornada.';
              nextNum = 16;
            }
          }
        }

        // Update UI
        elActiveMetaTag.textContent = currentPlayer ? `${currentPlayer.meta.race} • ${currentPlayer.meta.title}` : 'DUELO PVP TOP RANKS';
        updateLiveStatsUI();
        SoundEngine.playLanding(chosen.rarity);

        elRarityBadge.className = `px-4 py-1 rounded-full border text-lg font-black uppercase tracking-wider rarity-${chosen.rarity}`;
        elRarityBadge.textContent = chosen.rarity;
        elBonusText.textContent = bonusDisplay;
        elResultMain.textContent = chosen.label;
        const stepTitle = getRouletteConfig(num).name;
        elResultLore.textContent = loreDisplay || `${stepTitle} concluída!`;

        if (bonusDisplay !== '—' && bonusDisplay !== 'Sem bônus') {
          spawnFloatingText(bonusDisplay.split('•')[0].trim());
        }

        const rBox = document.getElementById('result-box');
        if (rBox) {
          rBox.classList.remove('animate-result-pop');
          void rBox.offsetWidth;
          rBox.classList.add('animate-result-pop');
          const glowCol = RARITY_COLOR[chosen.rarity] || '#a855f7';
          rBox.style.borderColor = glowCol;
          rBox.style.boxShadow = `0 0 36px ${glowCol}66`;
        }

        if (chosen.rarity === 'Lendário' || chosen.rarity === 'Mítico' || chosen.rarity === 'Épico') {
          const swLayer = document.getElementById('wheel-shockwave-layer');
          if (swLayer) {
            const ring = document.createElement('div');
            const ringColor = chosen.rarity === 'Mítico' ? 'border-rose-400' : chosen.rarity === 'Lendário' ? 'border-amber-400' : 'border-purple-400';
            ring.className = `w-[720px] h-[720px] rounded-full border-8 ${ringColor} animate-shockwave`;
            swLayer.appendChild(ring);
            setTimeout(() => ring.remove(), 900);
          }
        }

        if (chosen.rarity === 'Lendário' || chosen.rarity === 'Mítico') {
          elWheelContainer.classList.remove('animate-mythic-zoom');
          void elWheelContainer.offsetWidth;
          elWheelContainer.classList.add('animate-mythic-zoom');
          if (typeof confetti === 'function') {
            confetti({ particleCount: chosen.rarity === 'Mítico' ? 85 : 40, spread: 75, origin: { y: 0.55 } });
          }
        }

        currentPlayer.pendingNext = nextNum;

        if (config.autoPlay) {
          const pauseMs = (chosen.rarity === 'Mítico' || chosen.rarity === 'Lendário') ? 1150 : 700;
          scheduleAuto(() => advanceStep(), pauseMs * getSpeedMultiplier());
        }
      }

      function advanceStep() {
        if ((!currentPlayer && !isPvpMode) || isSpinning || showingCard) return;
        const next = isPvpMode ? 'PVP_END' : (currentPlayer.pendingNext ?? (currentRouletteNum + 1));
        if (next === 'PVP_END') {
          isPvpMode = false;
          activePvpMatch = null;
          if (pvpQueue.length > 0) {
            startPvpMatch(pvpQueue.shift());
          } else {
            pullNextPlayer();
          }
          return;
        }
        if (next === 'END' || next > 21) {
          finishCharacter();
          return;
        }
        currentRouletteNum = next;
        renderHeaderStep();
        if (config.autoPlay) {
          scheduleAuto(() => spinCurrentWheel(), 350 * getSpeedMultiplier());
        }
      }

      function skipToCharacterCard() {
        if (!currentPlayer) return;
        clearAutoTimers();
        if (spinAnimId) cancelAnimationFrame(spinAnimId);
        isSpinning = false;
        // Quick roll remaining base stats if 0
        for (const [n, sk] of [[11,'FOR'],[12,'RES'],[13,'VEL'],[14,'QI'],[15,'COM']]) {
          if (currentPlayer.base[sk] === 0) {
            const c = pickWeightedItem(ROULETTES[n].items);
            currentPlayer.base[sk] = c.baseVal;
          }
        }
        if (currentPlayer.meta.race === 'Humano') {
          const r2 = pickWeightedItem(ROULETTES[2].items);
          currentPlayer.meta.race = r2.label;
          applyBonus(r2.bonus);
        }
        if (currentPlayer.meta.title === 'Nenhum') {
          const r5 = pickWeightedItem(ROULETTES[5].items);
          currentPlayer.meta.title = r5.label;
          applyBonus(r5.bonus);
        }
        finishCharacter();
      }

      // =========================================================================
      // FINAL STATUS COMPLETO + TOP 3 UPDATE
      // =========================================================================
      function finishCharacter() {
        showingCard = true;
        const s = getComputedStats(currentPlayer);
        const rank = currentPlayer.meta.born ? getRankFromPower(s.total) : 'F';
        const finalPower = currentPlayer.meta.born ? s.total : 0;

        let madeTop3 = false;
        if (currentPlayer.meta.born) {
          const lowestTop3 = top3Ranking[2]?.power ?? 0;
          if (top3Ranking.length < 3 || finalPower > lowestTop3) {
            top3Ranking.push({
              username: currentPlayer.username,
              power: finalPower,
              rank,
              title: currentPlayer.meta.title !== 'Nenhum' ? currentPlayer.meta.title : currentPlayer.meta.race,
              avatar: currentPlayer.avatar
            });
            top3Ranking.sort((a, b) => b.power - a.power);
            top3Ranking = top3Ranking.slice(0, 3);
            safeSetStorage(STORAGE_RANK_KEY, top3Ranking);
            madeTop3 = true;
          }
        }
        renderTop3(madeTop3 ? currentPlayer.username : null);

        elCardAvatar.src = currentPlayer.avatar;
        elCardUsername.textContent = currentPlayer.username;
        elCardTitle.textContent = currentPlayer.meta.title !== 'Nenhum' ? currentPlayer.meta.title.toUpperCase() : currentPlayer.meta.race.toUpperCase();
        elCardLineageTag.textContent = currentPlayer.meta.born
          ? `${currentPlayer.meta.race} • ${currentPlayer.meta.age} • ${currentPlayer.meta.size} • ${currentPlayer.meta.alignment}`
          : 'Não nasceu nesta realidade!';
        elCardRank.textContent = rank;
        elCardPower.textContent = `${finalPower} PODER`;
        elCardFooterHandle.textContent = `${config.tiktokHandle || '@goeuntakata'} • Status Final`;

        if (currentPlayer.multiplier === 2) elCardBonusPill.classList.remove('hidden');
        else elCardBonusPill.classList.add('hidden');

        const statBars = [
          { name: 'FORÇA', val: s.FOR, color: 'from-rose-600 to-red-400' },
          { name: 'RESISTÊNCIA', val: s.RES, color: 'from-amber-500 to-yellow-300' },
          { name: 'VELOCIDADE', val: s.VEL, color: 'from-sky-500 to-cyan-300' },
          { name: 'QI', val: s.QI, color: 'from-purple-600 to-fuchsia-400' },
          { name: 'COMBATE', val: s.COM, color: 'from-emerald-500 to-teal-300' }
        ];

        elCardStatsBars.innerHTML = statBars.map(stItem => `
          <div class="flex items-center gap-4">
            <span class="w-40 text-lg font-black text-slate-200">${stItem.name}</span>
            <div class="flex-1 h-4 bg-white/10 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r ${stItem.color} rounded-full" style="width: ${Math.min(100, stItem.val * 2.5)}%"></div>
            </div>
            <span class="w-14 text-right text-2xl font-black text-amber-300">${stItem.val}</span>
          </div>
        `).join('');

        // Powers list
        if (currentPlayer.powers.length === 0) {
          elCardPowersList.innerHTML = '<span class="text-slate-400 italic">Nenhum poder sobrenatural</span>';
        } else {
          elCardPowersList.innerHTML = currentPlayer.powers.map(pw =>
            `<span class="px-3 py-1 rounded-full bg-purple-600/35 border border-purple-400/50 text-purple-100">${pw}</span>`
          ).join('');
        }

        // Conquests summary
        const lines = [
          `⚔️ <strong>Arma:</strong> ${currentPlayer.meta.weapon} • <strong>Alinhamento:</strong> ${currentPlayer.meta.alignment}`,
          currentPlayer.meta.allies.length ? `🤝 <strong>Aliados:</strong> ${currentPlayer.meta.allies.join(', ')}` : '',
          currentPlayer.meta.trains.length ? `🏋️ <strong>Treinos:</strong> ${currentPlayer.meta.trains.join(', ')}` : '',
          currentPlayer.meta.fightsWon > 0 ? `🔥 <strong>Vitórias em combate:</strong> ${currentPlayer.meta.fightsWon}` : '',
          currentPlayer.meta.gf ? `❤️ <strong>Moral:</strong> Encontrou uma namorada (+2 RES, +1 QI)` : '',
          `🏆 <strong>Desfecho:</strong> ${currentPlayer.meta.outcome}`
        ].filter(Boolean);

        elCardConquests.innerHTML = lines.map(l => `<div class="bg-black/40 px-4 py-2 rounded-xl border border-white/5">${l}</div>`).join('');

        elCardOverlay.classList.remove('hidden');
        elCardOverlay.classList.add('flex');
        SoundEngine.playRankTheme(rank);

        if (typeof confetti === 'function' && (rank === 'S' || rank === 'SS' || rank === 'SSS' || madeTop3)) {
          confetti({ particleCount: 110, spread: 90, origin: { y: 0.45 } });
        }

        if (config.autoPlay) {
          let sec = config.speed === 'turbo' ? 5 : config.speed === 'fast' ? 8 : 11;
          elCardCountdown.textContent = `Próximo em ${sec}s...`;
          const tickDown = () => {
            sec--;
            if (sec > 0 && showingCard) {
              elCardCountdown.textContent = `Próximo em ${sec}s...`;
              scheduleAuto(tickDown, 1000);
            } else if (showingCard) {
              pullNextPlayer();
            }
          };
          scheduleAuto(tickDown, 1000);
        } else {
          elCardCountdown.textContent = 'Pressione [N] para próximo';
        }
      }

      
// ===== Ficha PNG Rank SSS + som por rank =====
function saveSssCard(p, s) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1520;
  const g = c.getContext('2d');
  g.fillStyle = '#07040f'; g.fillRect(0, 0, 1080, 1520);
  g.strokeStyle = '#f59e0b'; g.lineWidth = 12; g.strokeRect(24, 24, 1032, 1472);
  const text = (t, x, y, size, color, align = 'center') => {
    g.font = `900 ${size}px Inter, sans-serif`; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y, 960);
  };
  text(p.username, 540, 130, 64, '#fff');
  text(p.meta.title !== 'Nenhum' ? p.meta.title : p.meta.race, 540, 195, 40, '#c084fc');
  text('SSS', 540, 400, 200, '#fbbf24');
  text(`${s.total} PODER`, 540, 480, 56, '#fff');
  text(`${p.meta.race} • ${p.meta.age} • ${p.meta.size} • ${p.meta.alignment}`, 540, 540, 30, '#cbd5e1');
  [['FORÇA','FOR'],['RESISTÊNCIA','RES'],['VELOCIDADE','VEL'],['QI','QI'],['COMBATE','COM']].forEach(([label, k], i) => {
    const y = 610 + i * 72;
    text(label, 70, y + 26, 30, '#e2e8f0', 'left');
    g.fillStyle = '#262038'; g.fillRect(360, y, 540, 28);
    g.fillStyle = '#a855f7'; g.fillRect(360, y, Math.min(540, s[k] * 13.5), 28);
    text(s[k], 1010, y + 28, 40, '#fbbf24', 'right');
  });
  let y = 1020;
  const para = (t, color) => {
    g.font = '700 28px Inter, sans-serif'; g.fillStyle = color; g.textAlign = 'center';
    let line = '';
    for (const w of t.split(' ')) {
      if (line && g.measureText(line + w).width > 940) { g.fillText(line, 540, y); y += 36; line = ''; }
      line += w + ' ';
    }
    g.fillText(line, 540, y); y += 48;
  };
  para('Poderes: ' + (p.powers.join(', ') || 'nenhum'), '#e9d5ff');
  para('Arma: ' + p.meta.weapon, '#fde68a');
  if (p.meta.allies.length) para('Aliados: ' + p.meta.allies.slice(-5).join(', '), '#bae6fd');
  if (p.meta.trains.length) para('Treinos: ' + p.meta.trains.slice(-8).join(', '), '#a7f3d0');
  para('Desfecho: ' + p.meta.outcome, '#fff');
  const url = c.toDataURL('image/png'), name = `ficha_SSS_${p.username.replace(/[^\w.-]/g, '')}.png`;
  if (window.AndroidBridge) window.AndroidBridge.savePng(url, name);
  else { const a = document.createElement('a'); a.href = url; a.download = name; a.click(); }
}
const baseFinishCharacter = finishCharacter;
finishCharacter = function () {
  baseFinishCharacter();
  const s = getComputedStats(currentPlayer);
  const rank = currentPlayer.meta.born ? getRankFromPower(s.total) : 'F';
  SoundEngine.playRank(rank);
  if (rank === 'SSS' && currentPlayer.meta.born) {
    sssHallOfFame.unshift({
      username: currentPlayer.username,
      power: s.total,
      rank: 'SSS',
      title: currentPlayer.meta.title !== 'Nenhum' ? currentPlayer.meta.title : currentPlayer.meta.race,
      race: currentPlayer.meta.race,
      savedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      playerSnapshot: JSON.parse(JSON.stringify(currentPlayer)),
      statsSnapshot: JSON.parse(JSON.stringify(s))
    });
    sssHallOfFame = sssHallOfFame.slice(0, 30);
    safeSetStorage(STORAGE_SSS_KEY, sssHallOfFame);
    renderSssHallOfFame();
    if (safeGetStorage('roleta_png', true)) saveSssCard(currentPlayer, s);
  }
};
