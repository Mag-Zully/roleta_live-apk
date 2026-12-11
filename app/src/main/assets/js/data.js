

      const STORAGE_RANK_KEY = 'roleta_stats_top3_v2';
      const STORAGE_CFG_KEY = 'roleta_stats_cfg_v2';
      const STORAGE_FOLLOWERS_KEY = 'roleta_stats_followers_v2';

      function safeGetStorage(key, fallback) {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch (e) { return fallback; }
      }
      function safeSetStorage(key, val) {
        try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
      }

      let config = safeGetStorage(STORAGE_CFG_KEY, {
        tiktokHandle: '@goeuntakata',
        tikfinityWs: '',
        tikfinityToken: '',
        giftFilter: 'Rose,Rosa',
        obsTransparent: false,
        speed: 'fast',
        autoPlay: true,
        autoDemo: true
      });

      let top3Ranking = safeGetStorage(STORAGE_RANK_KEY, [
        { username: '@yuzuki_dark', power: 112, rank: 'SSS', title: 'O Demônio Supremo', avatar: '' },
        { username: '@kuro_eclipse', power: 88, rank: 'S', title: 'O Anjo da Morte', avatar: '' },
        { username: '@akira_blood', power: 69, rank: 'A', title: 'O Vingador', avatar: '' }
      ]);

      const followersSet = new Set(safeGetStorage(STORAGE_FOLLOWERS_KEY, []));

      // Rank F -> SSS
      function getRankFromPower(p) {
        if (p >= 111) return 'SSS';
        if (p >= 96) return 'SS';
        if (p >= 81) return 'S';
        if (p >= 66) return 'A';
        if (p >= 51) return 'B';
        if (p >= 36) return 'C';
        if (p >= 21) return 'D';
        return 'F';
      }

      const RARITY_COLOR = {
        'Comum': '#64748b',
        'Raro': '#3b82f6',
        'Épico': '#a855f7',
        'Lendário': '#f59e0b',
        'Mítico': '#f43f5e'
      };

      const RARITY_WEIGHT = {
        'Comum': 40,
        'Raro': 28,
        'Épico': 18,
        'Lendário': 10,
        'Mítico': 4
      };

      // Helper to build stat object
      function st(FOR=0, RES=0, VEL=0, QI=0, COM=0) { return { FOR, RES, VEL, QI, COM }; }
      function stAll(v) { return { FOR: v, RES: v, VEL: v, QI: v, COM: v }; }
      function formatBonus(b) {
        if (!b) return 'Sem bônus';
        const parts = [];
        for (const k of ['FOR','RES','VEL','QI','COM']) {
          if (b[k]) parts.push(`${b[k] > 0 ? '+' : ''}${b[k]} ${k}`);
        }
        return parts.length ? parts.join(' • ') : 'Sem bônus';
      }

      // =========================================================================
      // COMPLETE 21 ROULETTES DATA
      // =========================================================================
      const RACES = [
        ['Humano',0,0,0,0,0], ['Anjo',1,2,2,2,1], ['Semi-Deus',4,4,3,2,3], ['Elfo',0,1,2,3,1],
        ['Goblin',0,0,1,1,0], ['Oni',4,4,0,-1,3], ['Demônio',3,3,2,2,3], ['Vampiro',2,3,3,2,1],
        ['Lobisomem',3,3,3,0,2], ['Fada',0,0,3,3,0], ['Gigante',5,5,-1,-1,1], ['Dragão',5,5,3,3,4],
        ['Espírito',0,2,3,3,1], ['Anjo Caído',3,3,3,2,3], ['Uchiha',1,1,2,3,3], ['Saiyajin',4,4,3,0,4],
        ['Ghoul',3,3,2,0,2], ['Híbrido',2,2,2,2,2], ['Humano Desperto',2,2,2,2,2], ['Tribu',1,1,1,1,1],
        ['Vazio Encarnado',4,4,4,4,4], ['Dragão Robô',4,5,1,3,2], ['Humano Encarnado',1,1,1,1,1],
        ['Deus',6,6,6,6,6], ['Ser Cósmico',6,6,6,6,6], ['Sombra',1,2,4,2,2], ['Kitsune',1,1,3,4,1],
        ['Yurei',0,2,2,2,1], ['Ceifador',3,3,3,2,4], ['Mutante',2,2,2,1,2], ['Androide',3,4,2,4,2],
        ['Golem',5,6,-2,0,1], ['Slime',0,4,1,1,0], ['Fênix',2,4,4,2,2], ['Kraken',5,5,1,1,2],
        ['Titã',6,6,0,0,2], ['Anão',2,3,-1,2,2], ['Elfo Negro',1,1,3,3,2], ['Sereia',0,1,2,3,0],
        ['Harpia',1,1,4,1,1]
      ].map(([label, f, r, v, q, c]) => {
        const sum = f+r+v+q+c;
        const rarity = sum >= 22 ? 'Mítico' : sum >= 15 ? 'Lendário' : sum >= 10 ? 'Épico' : sum >= 6 ? 'Raro' : 'Comum';
        return { label, bonus: st(f,r,v,q,c), rarity };
      });

      const AGES = [
        { label: 'Acabou de nascer', bonus: st(0,0,0,0,-2), rarity: 'Comum' },
        { label: '10 anos', bonus: st(), rarity: 'Comum' },
        { label: '20 anos', bonus: st(0,0,0,0,1), rarity: 'Comum' },
        { label: '30 anos', bonus: st(0,0,0,1,1), rarity: 'Raro' },
        { label: '50 anos', bonus: st(0,0,0,2,1), rarity: 'Raro' },
        { label: '100 anos', bonus: st(0,1,0,2,2), rarity: 'Épico' },
        { label: '500 anos', bonus: st(0,2,0,3,3), rarity: 'Lendário' },
        { label: '1000 anos', bonus: st(0,3,0,4,4), rarity: 'Mítico' },
        { label: 'Desconhecida', bonus: st(0,0,0,2,2), rarity: 'Épico' }
      ];

      const SIZES = [
        { label: '50cm', bonus: st(-2,0,2,0,0), rarity: 'Comum' },
        { label: '1m', bonus: st(-1,0,1,0,0), rarity: 'Comum' },
        { label: '1,60m', bonus: st(), rarity: 'Comum' },
        { label: '2m', bonus: st(1,1,0,0,0), rarity: 'Raro' },
        { label: '3m', bonus: st(2,2,-1,0,0), rarity: 'Raro' },
        { label: '5m', bonus: st(3,3,-2,0,0), rarity: 'Épico' },
        { label: '7m', bonus: st(4,4,-2,0,0), rarity: 'Lendário' },
        { label: '10m', bonus: st(5,5,-3,0,0), rarity: 'Mítico' }
      ];

      const TITLES = [
        ['Nenhum',0,0,0,0,0], ['O Insano',5,5,0,-2,4], ['O Veloz',0,0,5,0,2], ['O Intocável',0,5,3,0,2],
        ['O Imortal',0,6,0,1,0], ['O Destruidor',6,2,0,-1,3], ['O Silencioso',1,1,3,2,3], ['O Rei',2,2,1,3,3],
        ['O Monstro',5,4,1,-2,3], ['O Salvador',1,2,1,3,2], ['O Caçador',2,1,2,2,3], ['O Mago',0,0,0,5,1],
        ['O Cavaleiro',3,3,0,1,3], ['O Lendário',3,3,3,3,3], ['O Sábio',0,1,0,6,1], ['O Louco',3,3,3,-2,3],
        ['O Fantasma',0,2,4,2,2], ['O Anjo da Morte',4,3,3,2,4], ['O Demônio',4,3,2,2,3],
        ['O Deus da Guerra',6,4,2,2,5], ['O Imperador',3,3,2,4,4], ['O Herói Caído',4,3,2,0,4],
        ['O Vingador',4,2,2,1,4], ['O Protetor',1,5,0,2,2], ['O Tirano',5,4,1,3,3], ['O Eremita',0,1,0,4,2],
        ['O Nômade',1,2,3,1,2], ['O Justiceiro',3,2,2,2,3], ['O Carrasco',5,3,1,0,4], ['O Oráculo',0,0,0,6,0],
        ['O Vidente',0,0,0,5,0], ['O Alquimista',0,1,0,5,1], ['O Necromante',1,2,0,4,2],
        ['O Invocador',1,1,1,4,2], ['O Mestre das Sombras',2,2,4,3,3], ['O Senhor do Tempo',0,3,3,5,2],
        ['O Devorador',5,5,0,-1,2], ['O Eterno',2,6,2,3,2], ['O Último',3,3,3,3,3], ['O Primeiro',3,3,3,3,3],
        ['O Escolhido',3,3,3,3,4], ['O Amaldiçoado',4,4,2,-1,3], ['O Abençoado',2,3,2,3,2],
        ['O Errante',1,2,2,2,2], ['O Exilado',2,2,1,1,3], ['O Fora da Lei',2,1,2,1,3], ['O Pirata',2,2,2,1,3],
        ['O Ninja',1,1,4,2,4], ['O Samurai',2,2,2,2,5], ['O Guerreiro',3,3,1,1,3], ['O Assassino',2,1,4,3,5],
        ['O Caçador de Demônios',3,2,2,2,4], ['O Anjo Caído',4,3,3,2,3], ['O Demônio Supremo',5,5,3,3,4],
        ['O Rei Demônio',6,5,3,4,4], ['O Rei dos Monstros',6,6,2,1,3], ['O Imperador do Vazio',5,5,5,5,4]
      ].map(([label, f, r, v, q, c]) => {
        const sum = f+r+v+q+c;
        const rarity = sum >= 19 ? 'Mítico' : sum >= 14 ? 'Lendário' : sum >= 10 ? 'Épico' : sum >= 6 ? 'Raro' : 'Comum';
        return { label, bonus: st(f,r,v,q,c), rarity };
      });

      const POWERS = [
        ['Campo de Força', st(0,3,0,0,0), 'Raro'],
        ['Purificação', st(0,1,0,2,0), 'Raro'],
        ['Manipulação de probabilidades', st(0,0,0,4,0), 'Mítico'],
        ['Absorção de energia', st(2,3,0,0,0), 'Épico'],
        ['Reflexão de dano', st(0,4,0,0,0), 'Épico'],
        ['Perfeição espiritual', st(0,2,0,3,0), 'Épico'],
        ['Arma espiritual', st(2,0,0,0,3), 'Raro'],
        ['Imortalidade', st(0,6,0,0,0), 'Mítico'],
        ['Aura de medo', st(1,0,0,0,2), 'Raro'],
        ['Manipulação da alma', st(0,0,0,4,3), 'Mítico'],
        ['Controle de plantas', st(1,0,0,1,0), 'Comum'],
        ['Ressurreição', st(0,5,0,0,0), 'Mítico'],
        ['Domínio dimensional', st(0,0,0,5,3), 'Mítico'],
        ['Necromancia', st(0,0,0,3,2), 'Épico'],
        ['Intangibilidade', st(0,3,4,0,0), 'Épico'],
        ['Parar o tempo', st(0,0,6,4,0), 'Mítico'],
        ['Invencibilidade', st(3,6,0,0,0), 'Mítico'],
        ['Sobrevivência no espaço', st(0,3,0,0,0), 'Raro'],
        ['Geocinese', st(3,0,0,0,0), 'Raro'],
        ['Eletrocinese', st(3,0,2,0,0), 'Raro'],
        ['Respiração subaquática', st(0,1,0,0,0), 'Comum'],
        ['Manipulação do clima', st(3,0,0,2,0), 'Épico'],
        ['Fusão', st(3,3,0,0,0), 'Épico'],
        ['Distorção da realidade', st(0,0,0,6,0), 'Mítico'],
        ['Cura', st(0,3,0,1,0), 'Raro'],
        ['Indução de pesadelos', st(0,0,0,2,2), 'Raro'],
        ['Manipulação de veneno', st(2,0,0,0,1), 'Comum'],
        ['Visão espiritual', st(0,0,0,3,0), 'Raro'],
        ['Som espiritual', st(0,0,0,2,1), 'Comum'],
        ['Linguagem universal', st(0,0,0,2,0), 'Comum'],
        ['Existência em múltiplos lugares', st(0,0,5,3,0), 'Mítico'],
        ['Manipulação da gravidade', st(4,0,0,2,0), 'Épico'],
        ['Superforça', st(5,0,0,0,0), 'Épico'],
        ['Barreira dimensional', st(0,4,0,0,0), 'Épico'],
        ['Prisão dimensional', st(0,0,0,2,4), 'Épico'],
        ['Telecinese', st(2,0,0,3,0), 'Raro'],
        ['Teletransporte', st(0,0,5,0,0), 'Épico'],
        ['Criação de portais', st(0,0,4,2,0), 'Épico'],
        ['Manipulação do tempo', st(0,0,4,6,0), 'Mítico'],
        ['Manipulação do espaço', st(0,0,4,5,0), 'Mítico'],
        ['Manipulação da mente', st(0,0,0,5,0), 'Épico'],
        ['Controle mental', st(0,0,0,4,0), 'Épico'],
        ['Hipnose', st(0,0,0,3,0), 'Raro'],
        ['Ilusão', st(0,0,2,3,0), 'Raro'],
        ['Invisibilidade', st(0,0,3,0,0), 'Raro'],
        ['Super velocidade', st(0,0,5,0,0), 'Épico'],
        ['Super resistência', st(0,5,0,0,0), 'Épico'],
        ['Regeneração', st(0,5,0,0,0), 'Épico'],
        ['Voo', st(0,0,3,0,0), 'Raro'],
        ['Manipulação de fogo', st(3,0,0,0,0), 'Raro'],
        ['Manipulação de água', st(2,1,0,0,0), 'Comum'],
        ['Manipulação de terra', st(3,0,0,0,0), 'Raro'],
        ['Manipulação de ar', st(2,0,2,0,0), 'Raro'],
        ['Manipulação de raio', st(4,0,2,0,0), 'Épico'],
        ['Manipulação de gelo', st(3,0,0,0,0), 'Raro'],
        ['Manipulação de luz', st(0,0,3,2,0), 'Épico'],
        ['Manipulação de sombra', st(0,0,3,0,2), 'Épico'],
        ['Manipulação de sangue', st(3,0,0,0,2), 'Épico'],
        ['Manipulação de ossos', st(3,0,0,0,0), 'Raro'],
        ['Manipulação de metal', st(3,0,0,0,0), 'Raro'],
        ['Manipulação de energia', st(4,0,0,2,0), 'Épico'],
        ['Absorção de poder', st(2,4,0,0,0), 'Mítico'],
        ['Roubo de poder', st(0,0,0,2,4), 'Mítico'],
        ['Cópia de poder', st(0,0,0,5,0), 'Mítico'],
        ['Anulação de poder', st(0,5,0,3,0), 'Mítico'],
        ['Criação de vida', st(0,3,0,5,0), 'Mítico'],
        ['Destruição', st(6,0,0,0,0), 'Mítico'],
        ['Manipulação de destino', st(0,0,0,6,0), 'Mítico'],
        ['Manipulação de sorte', st(0,0,0,4,0), 'Épico'],
        ['Manipulação de caos', st(5,0,0,3,0), 'Mítico'],
        ['Manipulação de ordem', st(0,3,0,4,0), 'Épico'],
        ['Onisciência', st(0,0,0,6,0), 'Mítico'],
        ['Onipresença', st(0,0,6,0,0), 'Mítico'],
        ['Onipotência', stAll(6), 'Mítico', 1] // 1% chance
      ].map(([label, bonus, rarity, customWeight]) => ({ label, bonus, rarity, customWeight }));

      const BASE_SCALE_1_20 = [
        ['Abaixo da média', 1], ['Humano', 2], ['Atleta', 3], ['Superhumano', 4], ['Nível Parede', 5],
        ['Nível Construção', 6], ['Nível Quarteirão', 7], ['Nível Cidade', 8], ['Nível Montanha', 9],
        ['Nível Ilha', 10], ['Nível País', 11], ['Nível Continente', 12], ['Nível Lua', 13],
        ['Nível Planeta', 14], ['Nível Estrela', 15], ['Nível Sistema Solar', 16], ['Nível Galáxia', 17],
        ['Nível Universal', 18], ['Nível Multiversal', 19], ['Infinita', 20]
      ].map(([label, baseVal]) => ({
        label, baseVal,
        rarity: baseVal >= 17 ? 'Mítico' : baseVal >= 13 ? 'Lendário' : baseVal >= 9 ? 'Épico' : baseVal >= 5 ? 'Raro' : 'Comum'
      }));

      const SPEED_SCALE = [
        ['Paraplégico', 0], ['Abaixo da média', 1], ['Humano', 2], ['Atleta', 3], ['Superhumano', 4],
        ['Subsônico', 5], ['Transônico', 6], ['Supersônico', 7], ['Hipersônico', 8],
        ['Velocidade da Luz', 10], ['Relativístico', 12], ['Teletransporte', 15], ['Infinita', 20]
      ].map(([label, baseVal]) => ({
        label, baseVal,
        rarity: baseVal >= 15 ? 'Mítico' : baseVal >= 10 ? 'Lendário' : baseVal >= 7 ? 'Épico' : baseVal >= 4 ? 'Raro' : 'Comum'
      }));

      const QI_SCALE = [
        ['Burro', 1], ['Abaixo da média', 2], ['Mediano', 3], ['Acima da média', 4], ['Inteligente', 5],
        ['Gênio', 7], ['Instinto', 8], ['Supergênio', 9], ['Onisciente', 20]
      ].map(([label, baseVal]) => ({
        label, baseVal,
        rarity: baseVal >= 15 ? 'Mítico' : baseVal >= 9 ? 'Lendário' : baseVal >= 7 ? 'Épico' : baseVal >= 4 ? 'Raro' : 'Comum'
      }));

      const COM_SCALE = [
        ['Incompetente', 1], ['Destreinado', 2], ['Proficiente', 4], ['Habilidoso', 5],
        ['Mestre', 7], ['Grão-Mestre', 9], ['Absoluto', 12], ['Perfeito', 15], ['Transcendente', 20]
      ].map(([label, baseVal]) => ({
        label, baseVal,
        rarity: baseVal >= 15 ? 'Mítico' : baseVal >= 12 ? 'Lendário' : baseVal >= 7 ? 'Épico' : baseVal >= 4 ? 'Raro' : 'Comum'
      }));

      const ROULETTES = {
        1: { name: 'Você nasce?', items: [
          { label: 'Sim', rarity: 'Raro', customWeight: 88 },
          { label: 'Não', rarity: 'Comum', customWeight: 12 }
        ]},
        2: { name: 'Raça', items: RACES },
        3: { name: 'Qual a sua idade?', items: AGES },
        4: { name: 'Tamanho', items: SIZES },
        5: { name: 'Qual seu título?', items: TITLES },
        6: { name: 'Você tem algum poder?', items: [
          { label: 'Sim', rarity: 'Épico', customWeight: 78 },
          { label: 'Não (+3 COM)', rarity: 'Comum', bonus: st(0,0,0,0,3), customWeight: 22 }
        ]},
        7: { name: 'Quantos poderes?', items: [
          { label: '1 Poder', count: 1, rarity: 'Comum', customWeight: 22 },
          { label: '2 Poderes', count: 2, rarity: 'Raro', customWeight: 20 },
          { label: '3 Poderes', count: 3, rarity: 'Raro', customWeight: 16 },
          { label: '4 Poderes', count: 4, rarity: 'Épico', customWeight: 11 },
          { label: '5 Poderes', count: 5, rarity: 'Épico', customWeight: 8 },
          { label: '6 Poderes', count: 6, rarity: 'Lendário', customWeight: 6 },
          { label: '7 Poderes', count: 7, rarity: 'Lendário', customWeight: 5 },
          { label: '8 Poderes', count: 8, rarity: 'Lendário', customWeight: 4 },
          { label: '9 Poderes', count: 9, rarity: 'Mítico', customWeight: 3 },
          { label: '10 Poderes', count: 10, rarity: 'Mítico', customWeight: 2 },
          { label: 'Todos (3 Míticos!)', count: 'ALL', rarity: 'Mítico', customWeight: 3 }
        ]},
        8: { name: 'Quais poderes?', items: POWERS },
        9: { name: 'Você tem uma arma?', items: [
          { label: 'Sim', rarity: 'Épico', bonus: st(0,0,0,0,2), customWeight: 60 },
          { label: 'Não', rarity: 'Raro', bonus: st(1,0,0,0,1), customWeight: 40 }
        ]},
        '9_WEAPON': { name: 'Qual é a sua arma?', items: [
          { label: 'Adaga Comum', rarity: 'Comum', bonus: st(0,0,1,0,1) },
          { label: 'Espada de Ferro', rarity: 'Comum', bonus: st(1,0,0,0,1) },
          { label: 'Arco Longo', rarity: 'Raro', bonus: st(0,0,2,1,0) },
          { label: 'Katana Amaldiçoada', rarity: 'Raro', bonus: st(2,0,0,0,2) },
          { label: 'Lança Relâmpago', rarity: 'Épico', bonus: st(0,0,2,0,2) },
          { label: 'Martelo Titânico', rarity: 'Épico', bonus: st(4,1,0,0,0) },
          { label: 'Foice da Morte', rarity: 'Lendário', bonus: st(3,0,0,0,3) },
          { label: 'Excalibur', rarity: 'Lendário', bonus: st(3,2,0,0,3) },
          { label: 'Manopla Cósmica', rarity: 'Mítico', bonus: st(4,3,0,0,2) },
          { label: 'Espada do Infinito', rarity: 'Mítico', bonus: st(4,0,3,0,4) }
        ]},
        10: { name: 'O que você é?', items: [
          { label: 'Herói', rarity: 'Raro', bonus: st(0,1,0,1,0) },
          { label: 'Vilão', rarity: 'Épico', bonus: st(2,0,0,-1,2) },
          { label: 'Neutro', rarity: 'Lendário', bonus: stAll(1) }
        ]},
        11: { name: 'Força (Base)', statKey: 'FOR', items: BASE_SCALE_1_20 },
        12: { name: 'Resistência (Base)', statKey: 'RES', items: BASE_SCALE_1_20 },
        13: { name: 'Velocidade (Base)', statKey: 'VEL', items: SPEED_SCALE },
        14: { name: 'QI (Base)', statKey: 'QI', items: QI_SCALE },
        15: { name: 'Combate (Base)', statKey: 'COM', items: COM_SCALE },
        16: { name: 'E agora?', items: [
          { label: 'Você treina', action: 'train', rarity: 'Raro', customWeight: 22 },
          { label: 'Luta contra alguém', action: 'fight', rarity: 'Épico', customWeight: 22 },
          { label: 'Se alia a alguém', action: 'ally', rarity: 'Épico', customWeight: 20 },
          { label: 'Encontra uma namorada', action: 'gf', bonus: st(0,2,0,1,0), rarity: 'Lendário', customWeight: 12 },
          { label: 'Ganha novos poderes', action: 'more_power', rarity: 'Mítico', customWeight: 10 },
          { label: 'Aposenta', action: 'retire', rarity: 'Comum', customWeight: 18 }
        ]},
        '17_UNI': { name: 'Qual universo?', items: [
          { label: 'Naruto', rarity: 'Épico', customWeight: 18 },
          { label: 'Dragon Ball', rarity: 'Mítico', customWeight: 16 },
          { label: 'One Piece', rarity: 'Épico', customWeight: 16 },
          { label: 'Jujutsu Kaisen', rarity: 'Lendário', customWeight: 15 },
          { label: 'Bleach', rarity: 'Lendário', customWeight: 14 },
          { label: 'Solo Leveling', rarity: 'Mítico', customWeight: 12 },
          { label: 'Demon Slayer', rarity: 'Raro', customWeight: 14 },
          { label: 'Attack on Titan', rarity: 'Raro', customWeight: 12 }
        ]},
        18: { name: 'O que você treina?', items: [
          { label: 'Força', trainKey: 'FOR', bonus: st(3,0,0,0,0), rarity: 'Épico' },
          { label: 'Resistência', trainKey: 'RES', bonus: st(0,3,0,0,0), rarity: 'Épico' },
          { label: 'Velocidade', trainKey: 'VEL', bonus: st(0,0,3,0,0), rarity: 'Épico' },
          { label: 'QI', trainKey: 'QI', bonus: st(0,0,0,3,0), rarity: 'Épico' },
          { label: 'Combate', trainKey: 'COM', bonus: st(0,0,0,0,2), rarity: 'Lendário' }
        ]},
        19: { name: 'Quantos oponentes?', items: [
          { label: '1 Oponente', winCom: 0, rarity: 'Comum' },
          { label: '2 Oponentes', winCom: 1, rarity: 'Raro' },
          { label: '3 Oponentes', winCom: 2, rarity: 'Épico' },
          { label: '4 Oponentes', winCom: 3, rarity: 'Lendário' },
          { label: '5 Oponentes', winCom: 4, rarity: 'Mítico' }
        ]},
        20: { name: 'Oponente(s)', items: [
          { label: 'Tier S (Saitama/Goku/Gojo/Sukuna/Madara)', minPow: 85, maxPow: 105, rarity: 'Mítico' },
          { label: 'Tier A (Naruto/Sasuke/Luffy/Kaido/Ichigo)', minPow: 60, maxPow: 84, rarity: 'Épico' },
          { label: 'Tier B (Oponente Comum)', minPow: 30, maxPow: 59, rarity: 'Raro' }
        ]},
        21: { name: 'Você ganha?', items: [
          { label: 'Sim! Vitória!', outcome: 'win', bonus: stAll(3), rarity: 'Lendário', customWeight: 55 },
          { label: 'Não (Sobreviveu)', outcome: 'survive', bonus: st(-1,-2,0,0,0), rarity: 'Raro', customWeight: 25 },
          { label: 'Não (Morreu!)', outcome: 'die', bonus: st(0,-2,0,0,0), rarity: 'Comum', customWeight: 20 }
        ]}
      };

      const ALLY_UNIVERSES = {
        'Naruto': [
          { label: 'Naruto Uzumaki', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Madara Uchiha', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Sasuke Uchiha', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Itachi Uchiha', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Minato Namikaze', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Kakashi Hatake', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Pain (Nagato)', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Gaara', bonus: stAll(1), rarity: 'Raro' }
        ],
        'Dragon Ball': [
          { label: 'Goku', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Beerus', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Whis', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Vegeta', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Gohan', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Broly', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Piccolo', bonus: stAll(1), rarity: 'Épico' },
          { label: 'Freeza', bonus: stAll(2), rarity: 'Épico' }
        ],
        'One Piece': [
          { label: 'Luffy Gear 5', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Shanks', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Barba Branca', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Roronoa Zoro', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Kaido', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Trafalgar Law', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Sanji', bonus: stAll(1), rarity: 'Raro' }
        ],
        'Jujutsu Kaisen': [
          { label: 'Satoru Gojo', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Ryomen Sukuna', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Yuta Okkotsu', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Toji Fushiguro', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Yuji Itadori', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Megumi Fushiguro', bonus: stAll(1), rarity: 'Raro' }
        ],
        'Bleach': [
          { label: 'Ichigo Kurosaki', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Sosuke Aizen', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Genryusai Yamamoto', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Kenpachi Zaraki', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Byakuya Kuchiki', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Ulquiorra', bonus: stAll(2), rarity: 'Épico' }
        ],
        'Solo Leveling': [
          { label: 'Sung Jin-Woo', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Igris', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Beru', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Thomas Andre', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Cha Hae-In', bonus: stAll(1), rarity: 'Raro' }
        ],
        'Demon Slayer': [
          { label: 'Yoriichi Tsugikuni', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Muzan Kibutsuji', bonus: stAll(3), rarity: 'Mítico' },
          { label: 'Kokushibo', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Tanjiro Kamado', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Kyojuro Rengoku', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Giyu Tomioka', bonus: stAll(1), rarity: 'Raro' }
        ],
        'Attack on Titan': [
          { label: 'Levi Ackerman', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Eren Yeager', bonus: stAll(2), rarity: 'Lendário' },
          { label: 'Mikasa Ackerman', bonus: stAll(2), rarity: 'Épico' },
          { label: 'Erwin Smith', bonus: stAll(1), rarity: 'Raro' },
          { label: 'Reiner Braun', bonus: stAll(1), rarity: 'Raro' }
        ]
      };

      function getRouletteConfig(num) {
        if (num === '17_CHAR') {
          const uni = currentPlayer?.pendingAllyUniverse || 'Naruto';
          return {
            name: `Aliado (${uni})`,
            items: ALLY_UNIVERSES[uni] || ALLY_UNIVERSES['Naruto']
          };
        }
        if (num === 16) {
          const rounds = currentPlayer?.journeyRounds || 0;
          const items = ROULETTES[16].items.map(it => {
            if (it.action === 'retire') {
              return { ...it, customWeight: 16 + rounds * 12 };
            }
            return it;
          });
          return { name: ROULETTES[16].name, items };
        }
        if (num === 21 && currentPlayer?.pendingFight) {
          const { myPower, oppPower } = currentPlayer.pendingFight;
          const stronger = myPower > oppPower;
          return {
            name: ROULETTES[21].name,
            items: [
              { label: 'Sim! Vitória!', outcome: 'win', bonus: stAll(3), rarity: 'Lendário', customWeight: stronger ? 72 : 35 },
              { label: 'Não (Sobreviveu)', outcome: 'survive', bonus: st(-1,-2,0,0,0), rarity: 'Raro', customWeight: stronger ? 18 : 35 },
              { label: 'Não (Morreu!)', outcome: 'die', bonus: st(0,-2,0,0,0), rarity: 'Comum', customWeight: stronger ? 10 : 30 }
            ]
          };
        }
        return ROULETTES[num] || ROULETTES[1];
      }

      