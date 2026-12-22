(function () {
  const STORAGE_KEY = 'koth_naruto_state';
  const MAX_PARTICIPANTS = 8;
  const VIP_SLOTS = 5;
  const FREE_SLOTS = 3;
  const ROUND_NAMES = ['PEREMPAT FINAL', 'SEMIFINAL', 'FINAL'];
  const roomParams = new URLSearchParams(window.location.search);
  const roomKey = roomParams.get('room') || roomParams.get('key') || 'hervandisipada';
  const mqttTopic = `koth/naruto/${roomKey}`;
  const isAdminPage = Boolean(document.getElementById('participant-form'));
  let appData = makeBlankState();
  let mqttClient = null;
  let toastTimer = null;

  function makeEmptyModeData() {
    return {
      p1: null,
      p2: null,
      queue: [],
      saved: [],
      topRecords: Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, name: '-', char: '-', ws: 0 })),
      topRecord: { name: '-', char: '-', ws: 0 },
      vipConsecutiveCount: 0,
      tierStatus: { SROBOT: 'AKTIF', VIP: 'AKTIF', FREE: 'AKTIF' }
    };
  }

  function makeEmptyTournament() {
    return {
      mode: 'solo',
      name: 'Turnamen 1',
      participants: [],
      status: 'setup',
      live: false,
      bracket: null,
      activeMatchId: null,
      drawSteps: [],
      drawStartedAt: 0,
      drawDurationMs: 0
    };
  }

  function makeBlankState() {
    return {
      mode: 'solo',
      solo: makeEmptyModeData(),
      tim: makeEmptyModeData(),
      announcement: '',
      overlayListMode: 'queue',
      customCharacters: [],
      registeredUsers: [],
      tournament: makeEmptyTournament(),
      tournamentWinners: []
    };
  }

  function normalizeState(value) {
    const data = value && typeof value === 'object' ? value : makeBlankState();
    if (!data.solo && !data.tim) {
      const solo = makeEmptyModeData();
      ['p1', 'p2', 'queue', 'saved', 'topRecords', 'topRecord', 'vipConsecutiveCount', 'tierStatus'].forEach(key => {
        if (data[key] !== undefined) solo[key] = data[key];
      });
      data.solo = solo;
      data.tim = makeEmptyModeData();
    }
    if (!data.solo || typeof data.solo !== 'object') data.solo = makeEmptyModeData();
    if (!data.tim || typeof data.tim !== 'object') data.tim = makeEmptyModeData();

    if (!data.tournament || typeof data.tournament !== 'object') data.tournament = makeEmptyTournament();
    const tournament = data.tournament;
    if (tournament.mode !== 'solo' && tournament.mode !== 'tim') tournament.mode = 'solo';
    if (typeof tournament.name !== 'string' || !tournament.name.trim()) tournament.name = 'Turnamen 1';
    if (!Array.isArray(tournament.participants)) tournament.participants = [];
    const tierCounts = { VIP: 0, FREE: 0 };
    tournament.participants = tournament.participants
      .filter(player => player && typeof player.name === 'string' && player.name.trim())
      .slice(0, MAX_PARTICIPANTS)
      .map((player, index) => {
        const rawTier = player.tier === 'PIP' ? 'VIP' : player.tier;
        let tier = rawTier === 'VIP' || rawTier === 'FREE'
          ? rawTier
          : index < VIP_SLOTS ? 'VIP' : 'FREE';
        if (tier === 'VIP' && tierCounts.VIP >= VIP_SLOTS) tier = 'FREE';
        if (tier === 'FREE' && tierCounts.FREE >= FREE_SLOTS) tier = 'VIP';
        tierCounts[tier] += 1;
        return {
          id: String(player.id || `entrant-${index + 1}`),
          name: player.name.trim(),
          char: typeof player.char === 'string' ? player.char.trim() : '',
          tier: tier
        };
      });
    if (!['setup', 'drawing', 'running', 'finished'].includes(tournament.status)) tournament.status = 'setup';
    tournament.live = Boolean(tournament.live);
    if (!tournament.bracket || !Array.isArray(tournament.bracket.rounds)) {
      tournament.bracket = null;
      if (tournament.status === 'running' || tournament.status === 'finished') tournament.status = 'setup';
      tournament.activeMatchId = null;
    }
    if (!Array.isArray(tournament.drawSteps)) tournament.drawSteps = [];
    if (tournament.status === 'drawing' && (!tournament.drawSteps.length || !Number.isFinite(tournament.drawStartedAt) || !Number.isFinite(tournament.drawDurationMs) || tournament.drawDurationMs <= 0)) {
      tournament.status = 'setup';
      tournament.drawSteps = [];
      tournament.drawStartedAt = 0;
      tournament.drawDurationMs = 0;
    }
    if (!Array.isArray(data.tournamentWinners)) data.tournamentWinners = [];
    return data;
  }

  function getTournament() {
    return appData.tournament;
  }

  function getPlayerById(id) {
    if (!id) return null;
    return getTournament().participants.find(player => player.id === id) || null;
  }

  function getSavedPlayer(mode, id) {
    const saved = appData[mode] && appData[mode].saved;
    if (!Array.isArray(saved)) return null;
    return saved.find(player => player && String(player.id) === String(id)) || null;
  }

  function hasSavedVip(player) {
    return Boolean(player && (player.type === 'VIP' || player.type === 'PIP') &&
      Number.isSafeInteger(Number(player.matchesLeft)) && Number(player.matchesLeft) > 0);
  }

  function formatTournamentTier(tier) {
    const upper = String(tier || 'FREE').toUpperCase();
    return upper === 'VIP' || upper === 'PIP' ? 'PIP' : upper;
  }

  function renderSavedPlayerOptions() {
    const select = document.getElementById('saved-player-select');
    const modeLabel = document.getElementById('saved-player-mode-label');
    if (!select) return;
    const mode = getTournament().mode;
    const modeData = appData[mode];
    const players = modeData && Array.isArray(modeData.saved)
      ? modeData.saved.filter(player => player && player.id != null && typeof player.name === 'string' && player.name.trim()).slice()
      : [];
    players.sort((first, second) => first.name.localeCompare(second.name, undefined, { sensitivity: 'base', numeric: true }));
    if (modeLabel) modeLabel.textContent = mode.toUpperCase();
    select.innerHTML = `<option value="">Pilih peserta dari Tabungan ${mode.toUpperCase()}...</option>` +
      players.map(player => {
        const available = hasSavedVip(player);
        const tier = String(player.type || 'FREE').toUpperCase();
        const tierDisplay = formatTournamentTier(tier);
        const matches = Math.max(0, Math.floor(Number(player.matchesLeft) || 0));
        const detail = tierDisplay === 'PIP' ? `${matches} PIP` : `${tierDisplay} · ${matches} match`;
        return `<option value="${escapeHtml(String(player.id))}" ${available ? '' : 'disabled'}>${escapeHtml(player.name)} · ${detail}${available ? '' : ' (tidak tersedia)'}</option>`;
      }).join('');
  }

  function findMatch(matchId) {
    const rounds = getTournament().bracket && getTournament().bracket.rounds;
    if (!Array.isArray(rounds)) return null;
    for (let roundIndex = 0; roundIndex < rounds.length; roundIndex++) {
      const matches = rounds[roundIndex].matches || [];
      for (let matchIndex = 0; matchIndex < matches.length; matchIndex++) {
        if (matches[matchIndex].id === matchId) {
          return { match: matches[matchIndex], roundIndex: roundIndex, matchIndex: matchIndex };
        }
      }
    }
    return null;
  }

  function getActiveMatch() {
    const tournament = getTournament();
    return tournament.activeMatchId ? findMatch(tournament.activeMatchId) : null;
  }

  function isReadyMatch(match) {
    return Array.isArray(match.players) && match.players.length === 2 &&
      match.players.every(id => Boolean(getPlayerById(id))) && !match.winnerId;
  }

  function findNextReadyMatch() {
    const rounds = getTournament().bracket && getTournament().bracket.rounds;
    if (!Array.isArray(rounds)) return null;
    for (let roundIndex = 0; roundIndex < rounds.length; roundIndex++) {
      for (const match of rounds[roundIndex].matches || []) {
        if (isReadyMatch(match)) return match;
      }
    }
    return null;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 3500);
  }

  function setSyncStatus(message) {
    const status = document.getElementById('sync-status');
    if (status) status.textContent = message;
  }

  function saveState() {
    appData = normalizeState(appData);
    appData._ts = Date.now();
    const serialized = JSON.stringify(appData);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (error) {
      console.error('Gagal menyimpan state turnamen ke localStorage.', error);
      setSyncStatus('Gagal menyimpan lokal; periksa penyimpanan browser.');
    }

    if (mqttClient && mqttClient.connected) {
      mqttClient.publish(mqttTopic, serialized, { retain: true, qos: 0 }, error => {
        if (error) {
          console.error('Gagal sinkronisasi MQTT turnamen.', error);
          setSyncStatus('Sinkronisasi cloud gagal.');
        }
      });
    }

    if (window.location.protocol.startsWith('http') && !window.location.hostname.includes('github.io')) {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: serialized
      }).then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setSyncStatus('Tersinkron ke server lokal.');
      }).catch(error => {
        console.error('Gagal sinkronisasi ke server lokal.', error);
        setSyncStatus('Server lokal tidak dapat disinkronkan.');
      });
    }
    render();
  }

  function applyIncomingState(incoming) {
    if (!incoming || typeof incoming !== 'object') return;
    const previousTournament = appData.tournament;
    const previousWinners = appData.tournamentWinners;
    const incomingHasTournament = incoming.tournament && typeof incoming.tournament === 'object';
    const incomingHasWinners = Array.isArray(incoming.tournamentWinners);
    appData = normalizeState(incoming);
    if (!incomingHasTournament && previousTournament) appData.tournament = previousTournament;
    if (!incomingHasWinners && previousWinners) appData.tournamentWinners = previousWinners;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    } catch (error) {
      console.error('Gagal memperbarui cache state turnamen.', error);
    }
    render();
  }

  function showActivePlayer(player, label, side) {
    if (!player) {
      return `<div class="arena-player"><h3>${label}</h3><p>Menunggu peserta</p></div>`;
    }
    const button = getTournament().status === 'running'
      ? `<button class="success" type="button" onclick="declareTournamentWinner('${side}')">🏆 MENANG P1</button>`
      : '';
    const buttonLabel = side === 'p2' ? button.replace('MENANG P1', 'MENANG P2') : button;
    return `<div class="arena-player">
      <h3>${label}: ${escapeHtml(player.name)}</h3>
      <p>${escapeHtml(player.char || '-')}</p>
      ${buttonLabel}
    </div>`;
  }

  function renderAdmin() {
    const tournament = getTournament();
    const nameInput = document.getElementById('tournament-name');
    if (nameInput && document.activeElement !== nameInput) nameInput.value = tournament.name;
    const soloButton = document.getElementById('mode-solo');
    const teamButton = document.getElementById('mode-tim');
    if (soloButton) soloButton.classList.toggle('active', tournament.mode === 'solo');
    if (teamButton) teamButton.classList.toggle('active', tournament.mode === 'tim');

    const selectField = document.getElementById('character-select-field');
    if (selectField) selectField.hidden = tournament.mode === 'tim';
    const characterInput = document.getElementById('participant-char');
    if (characterInput) {
      if (tournament.mode === 'tim') characterInput.removeAttribute('list');
      else characterInput.setAttribute('list', 'tournament-characters');
      characterInput.placeholder = tournament.mode === 'tim'
        ? 'Ketik komposisi karakter tim secara manual'
        : 'Pilih atau ketik karakter';
    }
    const tierCounts = tournament.participants.reduce((counts, player) => {
      counts[player.tier] += 1;
      return counts;
    }, { VIP: 0, FREE: 0 });
    const participantCount = document.getElementById('participant-count');
    if (participantCount) {
      participantCount.textContent = `${tournament.participants.length}/${MAX_PARTICIPANTS} · PIP ${tierCounts.VIP}/${VIP_SLOTS} · FREE ${tierCounts.FREE}/${FREE_SLOTS}`;
    }
    renderSavedPlayerOptions();
    const tierInput = document.getElementById('participant-tier');
    if (tierInput) {
      const selectedTier = tierInput.value === 'FREE' ? 'FREE' : 'VIP';
      const selectedLimit = selectedTier === 'VIP' ? VIP_SLOTS : FREE_SLOTS;
      const fallbackTier = selectedTier === 'VIP' ? 'FREE' : 'VIP';
      const fallbackLimit = fallbackTier === 'VIP' ? VIP_SLOTS : FREE_SLOTS;
      tierInput.value = tierCounts[selectedTier] < selectedLimit ? selectedTier : fallbackTier;
      Array.from(tierInput.options).forEach(option => {
        const limit = option.value === 'VIP' ? VIP_SLOTS : FREE_SLOTS;
        option.disabled = tierCounts[option.value] >= limit;
      });
      tierInput.disabled = tournament.status !== 'setup' || tournament.participants.length >= MAX_PARTICIPANTS;
    }
    updateTournamentCharacterOptions();
    const drawButton = document.getElementById('draw-button');
    if (drawButton) {
      drawButton.disabled = tournament.status !== 'setup' || tournament.participants.length !== MAX_PARTICIPANTS;
      drawButton.textContent = tournament.status === 'setup'
        ? tournament.participants.length === MAX_PARTICIPANTS
          ? '🎲 MULAI TURNAMEN & ACAK BAGAN'
          : `Isi ${tournament.participants.length}/8 slot untuk mengacak`
        : tournament.status === 'drawing' ? '🎲 PROSES ACAK SEDANG BERJALAN'
          : tournament.status === 'finished' ? 'Turnamen selesai' : 'Turnamen sudah dimulai';
    }
    const resetButton = document.getElementById('reset-button');
    if (resetButton) resetButton.textContent = tournament.status === 'setup' && tournament.participants.length === 0
      ? 'Kosongkan Turnamen'
      : 'Turnamen Baru';
    const addButton = document.getElementById('add-participant-button');
    if (addButton) addButton.disabled = tournament.status !== 'setup' || tournament.participants.length >= MAX_PARTICIPANTS;
    const participantList = document.getElementById('participant-list');
    if (participantList) {
      participantList.innerHTML = tournament.participants.length
        ? tournament.participants.map((player, index) => `<li class="entrant">
            <span class="entrant-no">${index + 1}</span>
            <span><strong>${escapeHtml(player.name)}</strong><span class="entrant-char">${escapeHtml(player.char || 'Karakter belum diisi')}</span></span>
            <span class="entrant-tier ${player.tier.toLowerCase()}">${formatTournamentTier(player.tier)}</span>
            ${tournament.status === 'setup' ? `<button class="danger" type="button" onclick="removeTournamentParticipant(${index})">Hapus</button>` : ''}
          </li>`).join('')
        : '<li class="muted">Belum ada peserta.</li>';
    }

    const liveButton = document.getElementById('master-tour-live');
    if (liveButton) {
      liveButton.disabled = tournament.status === 'setup' || tournament.status === 'drawing';
      liveButton.textContent = tournament.status === 'setup' ? 'DAFTAR PESERTA TAMPIL DI OVERLAY'
        : tournament.status === 'drawing' ? '🎲 PENGUNDIAN SEDANG LIVE'
          : tournament.live ? '⏹ MATIKAN TOUR LIVE' : '🔴 AKTIFKAN TOUR LIVE';
      liveButton.classList.toggle('danger', tournament.live);
      liveButton.classList.toggle('success', !tournament.live);
    }
    renderAdminActiveMatch();
    renderAdminMatches();
    renderChampions('champion-list', false);
  }

  function renderAdminActiveMatch() {
    const container = document.getElementById('active-match');
    if (!container) return;
    const tournament = getTournament();
    const active = getActiveMatch();
    if (!active) {
      if (tournament.status === 'drawing') {
        container.innerHTML = '<p class="muted">Pengundian sedang berlangsung. Layar overlay menampilkan proses acak peserta.</p>';
        return;
      }
      const champions = appData.tournamentWinners;
      const champion = tournament.status === 'finished' && champions.length ? champions[champions.length - 1] : null;
      const rewardTickets = Number(champion && champion.rewardTickets);
      const rewardMode = champion && champion.rewardMode === 'tim' ? 'TIM' : 'SOLO';
      const rewardText = Number.isSafeInteger(rewardTickets) && rewardTickets > 0
        ? ` Hadiah ${rewardTickets}× PIP sudah masuk Tabungan ${rewardMode}.`
        : '';
      container.innerHTML = champion
        ? `<p class="muted">Turnamen selesai. Juara: <strong>${escapeHtml(champion.championName)}</strong>.${rewardText}</p>`
        : '<p class="muted">Belum ada pertandingan aktif. Bagan akan dimulai setelah admin menekan tombol mulai.</p>';
      return;
    }
    const [p1, p2] = active.match.players.map(getPlayerById);
    container.innerHTML = `<p class="muted">${ROUND_NAMES[active.roundIndex]} · BO1</p>
      <div class="arena-players">
        ${showActivePlayer(p1, 'P1', 'p1')}
        <div class="vs">VS</div>
        ${showActivePlayer(p2, 'P2', 'p2')}
      </div>`;
  }

  function renderAdminMatches() {
    const container = document.getElementById('match-list');
    if (!container) return;
    const bracket = getTournament().bracket;
    if (!bracket || !Array.isArray(bracket.rounds)) {
      container.innerHTML = getTournament().status === 'drawing'
        ? '<p class="muted">Undian sedang berjalan dan akan disusun menjadi bagan sesaat lagi.</p>'
        : '<p class="muted">Bagan akan muncul setelah admin menekan tombol mulai.</p>';
      return;
    }
    container.innerHTML = bracket.rounds.map((round, roundIndex) => `<section class="round">
      <h3>${ROUND_NAMES[roundIndex]}</h3>
      ${(round.matches || []).map(match => {
        const p1 = getPlayerById(match.players[0]);
        const p2 = getPlayerById(match.players[1]);
        const winner = getPlayerById(match.winnerId);
        const ready = p1 && p2;
        const isActive = getTournament().activeMatchId === match.id;
        return `<div class="match${isActive ? ' is-active' : ''}">
          <div class="match-player${winner && p1 && winner.id === p1.id ? ' winner' : ''}">P1 · ${escapeHtml(p1 ? p1.name : 'Menunggu')}${p1 ? `<span class="match-character">${escapeHtml(p1.char || '-')}</span>` : ''}</div>
          <div class="match-player${winner && p2 && winner.id === p2.id ? ' winner' : ''}">P2 · ${escapeHtml(p2 ? p2.name : 'Menunggu')}${p2 ? `<span class="match-character">${escapeHtml(p2.char || '-')}</span>` : ''}</div>
          ${winner ? `<span class="muted">🏆 ${escapeHtml(winner.name)} menang</span>` :
            ready ? `<button type="button" ${getTournament().status !== 'running' ? 'disabled' : ''} onclick="setActiveTournamentMatch('${match.id}')">${isActive ? 'ARENA AKTIF' : 'PILIH ARENA'}</button>` : '<span class="muted">Menunggu hasil ronde sebelumnya</span>'}
        </div>`;
      }).join('')}
    </section>`).join('');
  }

  function renderChampions(containerId, overlay) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const winners = appData.tournamentWinners
      .map((winner, index) => ({ winner: winner, index: index }))
      .reverse();
    if (!winners.length) {
      container.innerHTML = overlay
        ? '<div class="champion-empty">Belum ada juara turnamen.</div>'
        : '<span class="muted">Belum ada juara.</span>';
      return;
    }
    const items = winners.map(({ winner, index }, displayIndex) => {
      const label = winner.name || `Turnamen ${winners.length - displayIndex}`;
      const date = winner.completedAt ? new Date(winner.completedAt).toLocaleDateString('id-ID') : '';
      const reward = Number.isSafeInteger(Number(winner.rewardTickets)) && Number(winner.rewardTickets) > 0
        ? ` · Hadiah ${Number(winner.rewardTickets)}× PIP → Tabungan ${(winner.rewardMode || winner.mode || 'solo').toUpperCase()}`
        : '';
      return overlay
        ? `<div class="champion"><strong>🏆 ${escapeHtml(winner.championName || '-')}</strong><span>${escapeHtml(label)} · ${(winner.mode || 'solo').toUpperCase()} ${date ? `· ${escapeHtml(date)}` : ''}${escapeHtml(reward)}</span></div>`
        : `<form class="champion champion-edit" onsubmit="editTournamentWinner(event, ${index})">
            <strong>🏆 ${escapeHtml(label)} · ${(winner.mode || 'solo').toUpperCase()}</strong>
            <label>Nama pemenang<input name="championName" type="text" maxlength="40" value="${escapeHtml(winner.championName || '')}" required></label>
            <label>Karakter / komposisi<input name="championChar" type="text" maxlength="100" value="${escapeHtml(winner.championChar || '')}"></label>
            ${reward ? `<span>${escapeHtml(reward.trim().replace(/^· /, ''))}</span>` : ''}
            <button class="primary" type="submit">Simpan Juara</button>
          </form>`;
    }).join('');
    container.innerHTML = overlay
      ? `<div class="champion-track${winners.length > 1 ? ' is-moving' : ''}">${items}${winners.length > 1 ? items : ''}</div>`
      : items;
  }

  function renderOverlay() {
    const frame = document.getElementById('tournament-frame');
    if (!frame) return;
    const tournament = getTournament();
    const phaseClass = tournament.status === 'setup'
      ? 'phase-roster'
      : tournament.status === 'drawing'
        ? 'phase-drawing'
        : tournament.live ? 'phase-bracket' : 'phase-idle';
    ['phase-roster', 'phase-drawing', 'phase-bracket', 'phase-idle'].forEach(className => frame.classList.remove(className));
    frame.classList.add(phaseClass);
    const name = document.getElementById('overlay-tournament-name');
    const mode = document.getElementById('overlay-mode');
    const status = document.getElementById('overlay-status');
    if (name) name.textContent = tournament.name.toUpperCase();
    if (mode) mode.textContent = tournament.mode.toUpperCase() + ' · BO1';
    if (status) status.textContent = tournament.status === 'setup' ? 'DAFTAR PESERTA'
      : tournament.status === 'drawing' ? 'UNDIAN LIVE'
        : !tournament.live ? 'OFFLINE' : tournament.status === 'finished' ? 'SELESAI' : 'LIVE';

    const rosterHeading = document.getElementById('overlay-roster-heading');
    const rosterList = document.getElementById('overlay-roster-list');
    const vipParticipants = tournament.participants.filter(player => player.tier === 'VIP');
    const freeParticipants = tournament.participants.filter(player => player.tier === 'FREE');
    const rosterSlots = [
      ...Array.from({ length: VIP_SLOTS }, (_, index) => ({ tier: 'VIP', index: index, player: vipParticipants[index] })),
      ...Array.from({ length: FREE_SLOTS }, (_, index) => ({ tier: 'FREE', index: index, player: freeParticipants[index] }))
    ];
    if (rosterHeading) {
      rosterHeading.textContent = `PESERTA TERDAFTAR · PIP ${vipParticipants.length}/${VIP_SLOTS} · FREE ${freeParticipants.length}/${FREE_SLOTS}`;
    }
    if (rosterList) {
      rosterList.innerHTML = rosterSlots.map(slot => {
        const player = slot.player;
        const slotLabel = `${formatTournamentTier(slot.tier)} ${slot.index + 1}`;
        return player
          ? `<div class="roster-player"><span>${slotLabel}</span><strong>${escapeHtml(player.name)}</strong><span>${escapeHtml(player.char || 'Karakter belum diisi')}</span></div>`
          : `<div class="roster-player roster-slot"><span>${slotLabel}</span><strong>Menunggu peserta</strong><span>-</span></div>`;
      }).join('');
    }

    const drawSteps = tournament.drawSteps || [];
    const drawIndex = tournament.status === 'drawing' && drawSteps.length
      ? Math.min(drawSteps.length - 1, Math.floor(Math.max(0, Date.now() - tournament.drawStartedAt) / tournament.drawDurationMs * drawSteps.length))
      : -1;
    const drawStep = document.getElementById('overlay-draw-step');
    const drawPairs = document.getElementById('overlay-draw-pairs');
    if (drawStep && drawIndex >= 0) drawStep.textContent = `HASIL ACAK ${drawIndex + 1}/${drawSteps.length}`;
    if (drawPairs && drawIndex >= 0) {
      const stepKey = `${tournament.drawStartedAt}:${drawIndex}`;
      if (drawPairs.dataset.stepKey !== stepKey) {
        drawPairs.dataset.stepKey = stepKey;
        const drawOrder = drawSteps[drawIndex];
        drawPairs.innerHTML = Array.from({ length: 4 }, (_, index) => {
          const first = getPlayerById(drawOrder[index * 2]);
          const second = getPlayerById(drawOrder[index * 2 + 1]);
          return `<div class="draw-card">
            <strong>PERTANDINGAN ${index + 1}</strong>
            <span class="draw-player">${escapeHtml(first ? first.name : 'Menunggu')}</span>
            <span class="draw-vs">VS</span>
            <span class="draw-player">${escapeHtml(second ? second.name : 'Menunggu')}</span>
          </div>`;
        }).join('');
      }
    } else if (drawPairs) {
      drawPairs.dataset.stepKey = '';
    }

    const active = getActiveMatch() || (tournament.status === 'finished' ? findMatch('final-1') : null);
    const players = active ? active.match.players.map(getPlayerById) : [null, null];
    const p1Name = document.getElementById('overlay-p1-name');
    const p1Char = document.getElementById('overlay-p1-char');
    const p2Name = document.getElementById('overlay-p2-name');
    const p2Char = document.getElementById('overlay-p2-char');
    if (p1Name) p1Name.textContent = players[0] ? players[0].name : 'Menunggu...';
    if (p1Char) p1Char.textContent = players[0] ? players[0].char || '-' : '-';
    if (p2Name) p2Name.textContent = players[1] ? players[1].name : 'Menunggu...';
    if (p2Char) p2Char.textContent = players[1] ? players[1].char || '-' : '-';

    const bracketContainer = document.getElementById('overlay-bracket');
    if (bracketContainer) {
      const rounds = tournament.bracket && tournament.bracket.rounds;
      bracketContainer.innerHTML = Array.isArray(rounds)
        ? rounds.map((round, roundIndex) => `<section class="round">
            <div class="round-title">${ROUND_NAMES[roundIndex]}</div>
            ${(round.matches || []).map(match => {
              const p1 = getPlayerById(match.players[0]);
              const p2 = getPlayerById(match.players[1]);
              const winner = getPlayerById(match.winnerId);
              const activeClass = tournament.activeMatchId === match.id ? ' is-active' : '';
              return `<div class="match${activeClass}">
                <div class="match-player${winner && p1 && winner.id === p1.id ? ' winner' : ''}">${p1 ? escapeHtml(p1.name) : 'Menunggu'}${p1 ? `<span class="match-character">${escapeHtml(p1.char || '-')}</span>` : ''}</div>
                <div class="match-player${winner && p2 && winner.id === p2.id ? ' winner' : ''}">${p2 ? escapeHtml(p2.name) : 'Menunggu'}${p2 ? `<span class="match-character">${escapeHtml(p2.char || '-')}</span>` : ''}</div>
              </div>`;
            }).join('')}
          </section>`).join('')
        : '<div class="round"><div class="round-title">BAGAN</div><div class="match">Menunggu undian 8 peserta</div></div><div></div><div></div>';
    }
    renderChampions('overlay-champions', true);
  }

  function render() {
    if (isAdminPage) renderAdmin();
    else renderOverlay();
  }

  function setTournamentMode(mode) {
    const tournament = getTournament();
    if (tournament.status !== 'setup') {
      showToast('Mode tidak dapat diubah setelah bagan dibuat.');
      return;
    }
    if (mode !== 'solo' && mode !== 'tim') return;
    tournament.mode = mode;
    saveState();
  }

  function selectTournamentCharacter(value) {
    const characterInput = document.getElementById('participant-char');
    if (characterInput) characterInput.value = value;
    updateTournamentCharacterAvailability();
  }

  function selectTournamentSavedPlayer(id) {
    const nameInput = document.getElementById('participant-name');
    const charInput = document.getElementById('participant-char');
    if (!id) {
      nameInput.value = '';
      charInput.value = '';
      return;
    }
    const player = getSavedPlayer(getTournament().mode, id);
    if (!hasSavedVip(player)) {
      showToast('Peserta ini tidak memiliki PIP yang bisa dipakai pada mode turnamen ini.');
      renderSavedPlayerOptions();
      return;
    }
    nameInput.value = player.name;
    charInput.value = player.char || '';
  }

  function clearTournamentSavedSelection() {
    const select = document.getElementById('saved-player-select');
    if (select) select.value = '';
  }

  function updateTournamentName(value) {
    const tournament = getTournament();
    if (tournament.status !== 'setup') return;
    const name = value.trim();
    if (!name) return;
    tournament.name = name;
    saveState();
  }

  function addTournamentParticipant(event) {
    event.preventDefault();
    const tournament = getTournament();
    if (tournament.status !== 'setup') return;
    if (tournament.participants.length >= MAX_PARTICIPANTS) return;
    const nameInput = document.getElementById('participant-name');
    const charInput = document.getElementById('participant-char');
    const tierInput = document.getElementById('participant-tier');
    const savedPlayerSelect = document.getElementById('saved-player-select');
    const name = nameInput.value.trim();
    const character = charInput.value.trim();
    const tier = tierInput.value === 'FREE' ? 'FREE' : 'VIP';
    if (!name) {
      showToast('Nama pemain/tim wajib diisi.');
      nameInput.focus();
      return;
    }
    if (tournament.mode === 'solo' && character) {
      const availability = window.NARUTO_CHARACTER_RULES.getAvailability(character, tier);
      if (!availability.allowed) {
        showToast(availability.message);
        updateTournamentCharacterAvailability();
        charInput.focus();
        return;
      }
    }
    const savedPlayer = savedPlayerSelect.value
      ? getSavedPlayer(tournament.mode, savedPlayerSelect.value)
      : null;
    if (savedPlayerSelect.value &&
      (!hasSavedVip(savedPlayer) || savedPlayer.name.toLocaleLowerCase() !== name.toLocaleLowerCase())) {
      showToast('Tabungan PIP peserta berubah atau tidak cocok. Pilih ulang dari dropdown.');
      renderSavedPlayerOptions();
      return;
    }
    const tierCount = tournament.participants.filter(player => player.tier === tier).length;
    const tierLimit = tier === 'VIP' ? VIP_SLOTS : FREE_SLOTS;
    if (tierCount >= tierLimit) {
      showToast(`Slot ${formatTournamentTier(tier)} sudah penuh (${tierLimit} peserta).`);
      renderAdmin();
      tierInput.focus();
      return;
    }
    if (tournament.participants.some(player => player.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      showToast('Nama peserta sudah ada di daftar turnamen.');
      nameInput.focus();
      return;
    }
    tournament.participants.push({
      id: `entrant-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name,
      char: character,
      tier: tier
    });
    if (savedPlayer) savedPlayer.matchesLeft = Number(savedPlayer.matchesLeft) - 1;
    document.getElementById('participant-form').reset();
    saveState();
    nameInput.focus();
  }

  function removeTournamentParticipant(index) {
    const tournament = getTournament();
    if (tournament.status !== 'setup' || !Number.isInteger(index)) return;
    tournament.participants.splice(index, 1);
    saveState();
  }

  function drawTournamentBracket() {
    const tournament = getTournament();
    if (tournament.status !== 'setup' || tournament.participants.length !== MAX_PARTICIPANTS) {
      showToast('Isi semua 8 slot peserta sebelum mengacak bagan.');
      return;
    }
    const nameInput = document.getElementById('tournament-name');
    if (nameInput && nameInput.value.trim()) tournament.name = nameInput.value.trim();
    const participantIds = tournament.participants.map(player => player.id);
    const drawSteps = [];
    for (let step = 0; step < 8; step++) {
      const shuffled = participantIds.slice();
      for (let index = shuffled.length - 1; index > 0; index--) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
      }
      if (drawSteps.length && shuffled.join('|') === drawSteps[drawSteps.length - 1].join('|')) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      drawSteps.push(shuffled);
    }
    tournament.status = 'drawing';
    tournament.live = true;
    tournament.bracket = null;
    tournament.activeMatchId = null;
    tournament.drawSteps = drawSteps;
    tournament.drawStartedAt = Date.now();
    tournament.drawDurationMs = 8000;
    saveState();
    showToast('Pengundian dimulai dan sedang ditampilkan di overlay selama 8 detik.');
  }

  function completeTournamentDraw() {
    const tournament = getTournament();
    if (tournament.status !== 'drawing' || !tournament.drawSteps.length) return;
    const shuffledIds = tournament.drawSteps[tournament.drawSteps.length - 1];
    tournament.bracket = {
      rounds: [
        { matches: Array.from({ length: 4 }, (_, index) => ({
          id: `qf-${index + 1}`,
          players: [shuffledIds[index * 2], shuffledIds[index * 2 + 1]],
          winnerId: null
        })) },
        { matches: Array.from({ length: 2 }, (_, index) => ({
          id: `sf-${index + 1}`,
          players: [null, null],
          winnerId: null
        })) },
        { matches: [{ id: 'final-1', players: [null, null], winnerId: null }] }
      ]
    };
    tournament.status = 'running';
    tournament.live = true;
    tournament.activeMatchId = 'qf-1';
    tournament.drawSteps = [];
    tournament.drawStartedAt = 0;
    tournament.drawDurationMs = 0;
    saveState();
    showToast('Pengundian selesai. Bagan turnamen sekarang tampil di overlay.');
  }

  function setActiveTournamentMatch(matchId) {
    const tournament = getTournament();
    const result = findMatch(matchId);
    if (tournament.status !== 'running' || !result || !isReadyMatch(result.match)) return;
    tournament.activeMatchId = matchId;
    saveState();
  }

  function awardTournamentVip(winner, mode) {
    const rewardTickets = mode === 'solo' ? 15 : 10;
    const modeData = appData[mode];
    if (!Array.isArray(modeData.saved)) modeData.saved = [];
    let savedPlayer = modeData.saved.find(player =>
      player && (player.type === 'VIP' || player.type === 'PIP') && typeof player.name === 'string' &&
      player.name.toLocaleLowerCase() === winner.name.toLocaleLowerCase()
    );
    if (savedPlayer) {
      const currentTickets = Number(savedPlayer.matchesLeft);
      savedPlayer.matchesLeft = (Number.isSafeInteger(currentTickets) && currentTickets > 0 ? currentTickets : 0) + rewardTickets;
      if (!savedPlayer.char && winner.char) savedPlayer.char = winner.char;
      if (!savedPlayer.savedAt) savedPlayer.savedAt = Date.now();
    } else {
      savedPlayer = {
        id: `tournament-vip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: winner.name,
        char: winner.char || 'TBA',
        matchesLeft: rewardTickets,
        ws: 0,
        type: 'VIP',
        savedAt: Date.now()
      };
      modeData.saved.push(savedPlayer);
    }
    modeData.saved.sort((first, second) =>
      (first.name || '').localeCompare(second.name || '', undefined, { sensitivity: 'base', numeric: true })
    );
    return {
      tickets: rewardTickets,
      mode: mode
    };
  }

  function declareTournamentWinner(side) {
    const tournament = getTournament();
    const active = getActiveMatch();
    if (tournament.status !== 'running' || !active || active.match.winnerId) return;
    const playerId = active.match.players[side === 'p2' ? 1 : 0];
    const winner = getPlayerById(playerId);
    if (!winner) {
      showToast('Peserta pertandingan tidak ditemukan.');
      return;
    }
    if (!window.confirm(`Tetapkan ${winner.name} sebagai pemenang BO1?`)) return;
    active.match.winnerId = winner.id;
    if (active.roundIndex < tournament.bracket.rounds.length - 1) {
      const nextRound = tournament.bracket.rounds[active.roundIndex + 1];
      const nextMatch = nextRound.matches[Math.floor(active.matchIndex / 2)];
      nextMatch.players[active.matchIndex % 2] = winner.id;
    } else {
      tournament.status = 'finished';
      tournament.activeMatchId = null;
      const reward = awardTournamentVip(winner, tournament.mode);
      appData.tournamentWinners.push({
        id: `winner-${Date.now()}`,
        name: tournament.name,
        mode: tournament.mode,
        championName: winner.name,
        championChar: winner.char || '',
        completedAt: Date.now(),
        rewardTickets: reward.tickets,
        rewardMode: reward.mode
      });
      saveState();
      showToast(`🏆 ${winner.name} juara ${tournament.name}! ${reward.tickets}× PIP masuk Tabungan ${reward.mode.toUpperCase()}.`);
      return;
    }
    const nextMatch = findNextReadyMatch();
    tournament.activeMatchId = nextMatch ? nextMatch.id : null;
    saveState();
    showToast(`${winner.name} maju ke ronde berikutnya.`);
  }

  function editTournamentWinner(event, index) {
    event.preventDefault();
    const winner = appData.tournamentWinners[index];
    if (!winner) {
      showToast('Data juara turnamen tidak ditemukan.');
      return;
    }
    const form = event.currentTarget;
    const championName = form.elements.namedItem('championName').value.trim();
    if (!championName) {
      showToast('Nama pemenang wajib diisi.');
      return;
    }
    const championChar = form.elements.namedItem('championChar').value.trim();
    winner.championName = championName;
    winner.championChar = championChar;
    saveState();
    showToast('Data juara turnamen berhasil diperbarui.');
  }

  function toggleTournamentLive() {
    const tournament = getTournament();
    if (tournament.status !== 'running' && tournament.status !== 'finished') {
      showToast('Daftar peserta dan proses undian tampil otomatis di overlay.');
      return;
    }
    tournament.live = !tournament.live;
    saveState();
    showToast(tournament.live ? 'Overlay turnamen diaktifkan.' : 'Overlay turnamen dimatikan.');
  }

  function resetTournament() {
    const tournament = getTournament();
    if (!window.confirm('Mulai turnamen baru? Riwayat juara sebelumnya tetap disimpan.')) return;
    const nextName = `Turnamen ${appData.tournamentWinners.length + 1}`;
    appData.tournament = makeEmptyTournament();
    appData.tournament.name = nextName;
    saveState();
  }

  function populateCharacterInputs() {
    updateTournamentCharacterOptions();
  }

  function updateTournamentCharacterOptions() {
    const select = document.getElementById('participant-char-select');
    const datalist = document.getElementById('tournament-characters');
    if (!select || !datalist) return;

    const chars = window.NARUTO_CHARACTER_RULES.getOptions();
    const tierInput = document.getElementById('participant-tier');
    const tier = tierInput && tierInput.value === 'FREE' ? 'FREE' : 'VIP';
    const characterInput = document.getElementById('participant-char');
    const currentValue = characterInput ? characterInput.value.trim() : select.value;
    select.innerHTML = '<option value="">Pilih dari daftar karakter...</option>';
    chars.forEach(character => {
      const availability = window.NARUTO_CHARACTER_RULES.getAvailability(character, tier);
      const option = document.createElement('option');
      option.value = character;
      option.textContent = availability.allowed ? character : `${character} [${availability.reason}]`;
      option.disabled = !availability.allowed;
      select.appendChild(option);
    });
    select.value = chars.find(character =>
      window.NARUTO_CHARACTER_RULES.normalizeName(character) ===
      window.NARUTO_CHARACTER_RULES.normalizeName(currentValue)
    ) || '';
    datalist.innerHTML = chars.map(character => `<option value="${escapeHtml(character)}">`).join('');
    updateTournamentCharacterAvailability();
  }

  function updateTournamentCharacterAvailability() {
    const warning = document.getElementById('participant-char-warning');
    const characterInput = document.getElementById('participant-char');
    if (!warning || !characterInput) return true;

    const character = characterInput.value.trim();
    if (getTournament().mode !== 'solo') {
      warning.hidden = true;
      warning.textContent = '';
      return true;
    }

    const select = document.getElementById('participant-char-select');
    if (select) {
      const normalized = window.NARUTO_CHARACTER_RULES.normalizeName(character);
      const matchingOption = Array.from(select.options).find(option =>
        option.value && window.NARUTO_CHARACTER_RULES.normalizeName(option.value) === normalized
      );
      select.value = matchingOption ? matchingOption.value : '';
    }
    if (!character) {
      warning.hidden = true;
      warning.textContent = '';
      return true;
    }

    const tierInput = document.getElementById('participant-tier');
    const tier = tierInput && tierInput.value === 'FREE' ? 'FREE' : 'VIP';
    const availability = window.NARUTO_CHARACTER_RULES.getAvailability(character, tier);
    warning.textContent = availability.allowed ? '' : availability.message;
    warning.hidden = availability.allowed;
    return availability.allowed;
  }

  function preserveRoomLinks() {
    if (!window.location.search) return;
    const overlayLink = document.querySelector('a[href="tournament-overlay.html"]');
    const adminLink = document.querySelector('a[href="index.html"]');
    if (overlayLink) overlayLink.href = `tournament-overlay.html${window.location.search}`;
    if (adminLink) adminLink.href = `index.html${window.location.search}`;
  }

  async function loadServerState() {
    try {
      const response = await fetch('/api/state');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      applyIncomingState(await response.json());
      setSyncStatus('Tersambung ke server lokal.');
    } catch (error) {
      console.error('Gagal mengambil state dari server lokal.', error);
      setSyncStatus('Tidak dapat membaca server lokal; memakai state browser/cloud.');
    }
  }

  function connectLocalEvents() {
    const events = new EventSource('/api/events');
    events.onmessage = event => {
      try {
        applyIncomingState(JSON.parse(event.data));
      } catch (error) {
        console.error('State SSE turnamen tidak valid.', error);
      }
    };
    events.onerror = () => setSyncStatus('Koneksi server terputus; mencoba menyambung ulang...');
  }

  function connectCloud() {
    if (typeof window.mqtt === 'undefined') return;
    try {
      mqttClient = window.mqtt.connect('wss://broker.emqx.io:8084/mqtt', {
        clientId: `tour_${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        reconnectPeriod: 2500
      });
      mqttClient.on('connect', () => {
        mqttClient.subscribe(mqttTopic, { qos: 0 }, error => {
          if (error) {
            console.error('Gagal subscribe MQTT turnamen.', error);
            setSyncStatus('Gagal berlangganan sinkronisasi cloud.');
            return;
          }
          if (!window.location.protocol.startsWith('http') || window.location.hostname.includes('github.io')) {
            setSyncStatus('Tersambung ke sinkronisasi cloud.');
          }
        });
      });
      mqttClient.on('message', (topic, payload) => {
        try {
          applyIncomingState(JSON.parse(payload.toString()));
        } catch (error) {
          console.error('Pesan MQTT turnamen tidak valid.', error);
        }
      });
      mqttClient.on('error', error => {
        console.error('Koneksi MQTT turnamen bermasalah.', error);
        setSyncStatus('Koneksi cloud bermasalah; mencoba menyambung ulang...');
      });
    } catch (error) {
      console.error('Gagal memulai sinkronisasi MQTT.', error);
      setSyncStatus('Sinkronisasi cloud tidak tersedia.');
    }
  }

  function initialize() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) appData = normalizeState(JSON.parse(saved));
    } catch (error) {
      console.error('State turnamen di browser tidak valid.', error);
      setSyncStatus('Gagal membaca state browser.');
    }
    populateCharacterInputs();
    preserveRoomLinks();
    if (isAdminPage) {
      const nameInput = document.getElementById('tournament-name');
      nameInput.addEventListener('change', () => updateTournamentName(nameInput.value));
      const tierInput = document.getElementById('participant-tier');
      if (tierInput) tierInput.addEventListener('change', updateTournamentCharacterOptions);
      const characterInput = document.getElementById('participant-char');
      if (characterInput) characterInput.addEventListener('input', updateTournamentCharacterAvailability);
    }
    render();
    window.setInterval(() => {
      const tournament = getTournament();
      if (tournament.status !== 'drawing') return;
      if (isAdminPage && Date.now() >= tournament.drawStartedAt + tournament.drawDurationMs) {
        completeTournamentDraw();
      } else if (!isAdminPage) {
        renderOverlay();
      }
    }, 200);

    if (window.location.protocol.startsWith('http') && !window.location.hostname.includes('github.io')) {
      loadServerState();
      connectLocalEvents();
    } else {
      setSyncStatus('Sinkronisasi cloud tersedia.');
    }
    connectCloud();
    window.addEventListener('storage', event => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        applyIncomingState(JSON.parse(event.newValue));
      } catch (error) {
        console.error('State turnamen dari tab lain tidak valid.', error);
      }
    });
  }

  window.setTournamentMode = setTournamentMode;
  window.selectTournamentCharacter = selectTournamentCharacter;
  window.addTournamentParticipant = addTournamentParticipant;
  window.editTournamentWinner = editTournamentWinner;
  window.removeTournamentParticipant = removeTournamentParticipant;
  window.drawTournamentBracket = drawTournamentBracket;
  window.setActiveTournamentMatch = setActiveTournamentMatch;
  window.declareTournamentWinner = declareTournamentWinner;
  window.toggleTournamentLive = toggleTournamentLive;
  window.resetTournament = resetTournament;

  initialize();
})();
