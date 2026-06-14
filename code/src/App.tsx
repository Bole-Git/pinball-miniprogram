/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { 
  Award, 
  Coins, 
  Flame, 
  Info, 
  Play, 
  RotateCcw, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  Zap, 
  TrendingUp, 
  X,
  Target,
  Plus,
  Minus,
  HelpCircle
} from 'lucide-react';
import { sound } from './utils/audio';

// Constants
const CANVAS_WIDTH = 380;
const CANVAS_HEIGHT = 540;
const BALL_RADIUS = 7;
const PLAYFIELD_WIDTH = 345; // Launcher lane offset
const GRAVITY = 0.16;
const BOUNCE_RESTITUTION = 0.58; // Retro rebound dampener
const BUMPER_PUSH = 1.4; // Bumper push-off speed boost
const INITIAL_BALL_X = 362.5;
const INITIAL_BALL_Y = 485;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  decay: number;
  isStar?: boolean;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  speedY: number;
}

interface Peg {
  x: number;
  y: number;
  radius: number;
  lastHit: number; // timestamp
}

interface Bumper {
  x: number;
  y: number;
  radius: number;
  label: string;
  color: string;
  lastHit: number; // timestamp
}

interface Achievement {
  id: string;
  title: string;
  desc: string;
  unlocked: boolean;
  type: 'shoot' | 'multiplier' | 'bounces' | 'roller' | 'rich' | 'recovery' | 'cards';
}

interface Stats {
  totalBets: number;
  totalWon: number;
  totalLost: number;
  maxMultiplierHit: number;
  maxCoinsWon: number;
  totalSpins: number;
  bumperHits: number;
}

interface OwnedPet {
  id: string;
  templateId: string;
  name: string;
  rarity: 'N' | 'R' | 'SR' | 'SSR';
  level: number;
  xp: number;
  hunger: number;
  hygiene: number;
  affection: number;
  stamina: number;
  health: number;
  str: number;
  agi: number;
  int: number;
  vit: number;
  luk: number;
  charm: number;
  headwear: string;
  clothing: string;
  collar: string;
  effect: string;
  background: string;
}

interface IncubatorSlot {
  id: string;
  eggType: 'common' | 'rare' | 'neon';
  timeLeft: number;
  totalTime: number;
  status: 'hatching' | 'ready';
}

interface CosmeticItem {
  id: string;
  name: string;
  emoji: string;
  category: 'headwear' | 'clothing' | 'collar' | 'effect' | 'background';
  price: number; // Point Cards cost
  charmBonus: number;
}

const PET_TEMPLATES = [
  { id: 'nomi', name: '糯米团', emoji: '🍡', rarity: 'N' as const, focus: '体力', desc: '圆滚软弹，新手友好', baseStr: 8, baseAgi: 6, baseInt: 4, baseVit: 15, baseLuk: 5 },
  { id: 'bombie', name: '蹦蹦兽', emoji: '🐰', rarity: 'N' as const, focus: '敏捷', desc: '跳跃动效特别夸张', baseStr: 7, baseAgi: 14, baseInt: 5, baseVit: 6, baseLuk: 6 },
  { id: 'pupu', name: '噗噗鸭', emoji: '🦆', rarity: 'N' as const, focus: '幸运', desc: '呆萌反应极为丰富', baseStr: 5, baseAgi: 5, baseInt: 5, baseVit: 8, baseLuk: 15 },
  { id: 'hairball', name: '毛球怪', emoji: '👾', rarity: 'R' as const, focus: '防御/体力', desc: '洗澡前后洗出神圣光芒', baseStr: 9, baseAgi: 7, baseInt: 5, baseVit: 16, baseLuk: 5 },
  { id: 'gulu', name: '咕噜猫', emoji: '🐱', rarity: 'R' as const, focus: '敏捷', desc: '超强傲娇，极佳换装模特', baseStr: 10, baseAgi: 15, baseInt: 8, baseVit: 8, baseLuk: 7 },
  { id: 'lizard', name: '小火蜥', emoji: '🦎', rarity: 'R' as const, focus: '力量', desc: '脾气大爱喷火，战斗猛烈', baseStr: 16, baseAgi: 9, baseInt: 6, baseVit: 10, baseLuk: 4 },
  { id: 'glassy', name: '玻璃兔', emoji: '🐇', rarity: 'R' as const, focus: '智力', desc: '安静聪慧，神秘星月魔法', baseStr: 5, baseAgi: 8, baseInt: 16, baseVit: 7, baseLuk: 8 },
  { id: 'neonfox', name: '霓虹狐', emoji: '🦊', rarity: 'SR' as const, focus: '敏捷·智力', desc: '电光闪烁，主场景排面王', baseStr: 12, baseAgi: 18, baseInt: 17, baseVit: 10, baseLuk: 11 },
  { id: 'steelbear', name: '钢牙熊', emoji: '🐻', rarity: 'SR' as const, focus: '力量·体力', desc: '咬定金币不放松的战斗狂', baseStr: 22, baseAgi: 10, baseInt: 8, baseVit: 18, baseLuk: 8 },
  { id: 'jelly', name: '星星水母', emoji: '🪼', rarity: 'SR' as const, focus: '智力·魅力', desc: '半透明绚丽彩光，选美翘楚', baseStr: 10, baseAgi: 11, baseInt: 22, baseVit: 11, baseLuk: 10 },
  { id: 'money', name: '招财貘', emoji: '🐘', rarity: 'SR' as const, focus: '幸运·聚财', desc: '呼呼大睡时中奖概率翻番', baseStr: 11, baseAgi: 10, baseInt: 10, baseVit: 11, baseLuk: 24 },
  { id: 'lunarcat', name: '月影猫', emoji: '🐈‍⬛', rarity: 'SSR' as const, focus: '敏捷·幸运', desc: '高冷月夜仙灵，尊贵至极', baseStr: 18, baseAgi: 26, baseInt: 15, baseVit: 15, baseLuk: 20 },
  { id: 'voltdragon', name: '电光龙', emoji: '🐉', rarity: 'SSR' as const, focus: '力量·敏捷', desc: '霸铠电鳞，对战竞技场霸王', baseStr: 28, baseAgi: 24, baseInt: 14, baseVit: 18, baseLuk: 12 },
  { id: 'whale', name: '宝石鲸', emoji: '🐳', rarity: 'SSR' as const, focus: '体力·智力', desc: '神圣巨灵，伴有绚丽极光海', baseStr: 16, baseAgi: 14, baseInt: 28, baseVit: 28, baseLuk: 10 }
];

const COSMETIC_ITEMS: CosmeticItem[] = [
  // Headwear
  { id: 'crown', name: '皇家金冠', emoji: '👑', category: 'headwear', price: 8, charmBonus: 15 },
  { id: 'ribbon', name: '少女红结', emoji: '🎀', category: 'headwear', price: 3, charmBonus: 5 },
  { id: 'cap', name: '街头潮帽', emoji: '🧢', category: 'headwear', price: 4, charmBonus: 8 },
  { id: 'halo', name: '天使光环', emoji: '😇', category: 'headwear', price: 12, charmBonus: 25 },
  // Clothing
  { id: 'cape', name: '华贵斗篷', emoji: '🧥', category: 'clothing', price: 8, charmBonus: 15 },
  { id: 'apron', name: '工作围裙', emoji: '🎽', category: 'clothing', price: 4, charmBonus: 8 },
  { id: 'suit', name: '暗影服', emoji: '🥋', category: 'clothing', price: 10, charmBonus: 20 },
  { id: 'armor', name: '神话重甲', emoji: '🛡️', category: 'clothing', price: 16, charmBonus: 35 },
  // Collar
  { id: 'bell', name: '招财金铃', emoji: '🔔', category: 'collar', price: 3, charmBonus: 6 },
  { id: 'gem', name: '源石项圈', emoji: '💎', category: 'collar', price: 8, charmBonus: 18 },
  // Effect
  { id: 'sparkles', name: '璀璨爱心', emoji: '✨', category: 'effect', price: 6, charmBonus: 12 },
  { id: 'bubble', name: '上升气泡', emoji: '🫧', category: 'effect', price: 4, charmBonus: 8 },
  { id: 'flame', name: '魔骸幽火', emoji: '🔥', category: 'effect', price: 10, charmBonus: 22 },
  // Background
  { id: 'cyber_room', name: '赛博空间', emoji: '🚀', category: 'background', price: 8, charmBonus: 15 },
  { id: 'arcade', name: '复古电玩', emoji: '🎰', category: 'background', price: 10, charmBonus: 20 },
  { id: 'beach', name: '阳光沙滩', emoji: '🏖️', category: 'background', price: 12, charmBonus: 25 }
];

const OPPONENTS = [
  { id: 'op_nomi', name: '野生糯米团', emoji: '🍡', level: 1, baseStr: 7, baseAgi: 5, baseInt: 4, baseVit: 11, baseLuk: 4 },
  { id: 'op_gulu', name: '快活小橘猫', emoji: '🐱', level: 4, baseStr: 12, baseAgi: 16, baseInt: 8, baseVit: 12, baseLuk: 8 },
  { id: 'op_lizard', name: '暴躁火蜥蜴', emoji: '🦎', level: 9, baseStr: 22, baseAgi: 15, baseInt: 10, baseVit: 20, baseLuk: 6 },
  { id: 'op_bear', name: '钢铁泰坦熊', emoji: '🐻', level: 16, baseStr: 38, baseAgi: 14, baseInt: 12, baseVit: 35, baseLuk: 12 },
  { id: 'op_dragon', name: '虚空九界龙', emoji: '🐉', level: 25, baseStr: 55, baseAgi: 48, baseInt: 42, baseVit: 50, baseLuk: 22 }
];

export default function App() {
  // Game balances and scores
  const [marbles, setMarbles] = useState<number>(() => {
    const saved = localStorage.getItem('marbles_count');
    return saved ? parseInt(saved, 10) : 500;
  });

  const [sessionScore, setSessionScore] = useState<number>(() => {
    const saved = localStorage.getItem('marbles_session_score');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [scoreCards, setScoreCards] = useState<number>(() => {
    const saved = localStorage.getItem('marbles_score_cards');
    return saved ? parseInt(saved, 10) : 0;
  });

  const [activeTab, setActiveTab] = useState<'pinball' | 'pet' | 'gacha' | 'wardrobe'>('pinball');
  const [petMood, setPetMood] = useState<'idle' | 'eating' | 'bathing' | 'playing'>('idle');
  const [isRenaming, setIsRenaming] = useState<boolean>(false);
  const [tempPetName, setTempPetName] = useState<string>('');

  // Multi-Pet States
  const [ownedPets, setOwnedPets] = useState<OwnedPet[]>(() => {
    const saved = localStorage.getItem('pet_owned_list');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    // Default legacy pet to migrate or start with
    const defaultPet: OwnedPet = {
      id: 'boki_legacy',
      templateId: 'gulu', // default Gulu cat emoji Template
      name: localStorage.getItem('pet_name') || '波奇酱',
      rarity: 'R',
      level: parseInt(localStorage.getItem('pet_level') || '1', 10),
      xp: parseInt(localStorage.getItem('pet_xp') || '0', 10),
      hunger: parseInt(localStorage.getItem('pet_hunger') || '60', 10),
      hygiene: parseInt(localStorage.getItem('pet_hygiene') || '60', 10),
      affection: parseInt(localStorage.getItem('pet_affection') || '60', 10),
      stamina: 100,
      health: 100,
      str: 10,
      agi: 15,
      int: 8,
      vit: 8,
      luk: 7,
      charm: 10,
      headwear: 'none',
      clothing: 'none',
      collar: 'none',
      effect: 'none',
      background: 'default'
    };
    return [defaultPet];
  });

  const [activePetId, setActivePetId] = useState<string>(() => {
    return localStorage.getItem('pet_active_id') || 'boki_legacy';
  });

  // Incubator
  const [incubatorEggs, setIncubatorEggs] = useState<IncubatorSlot[]>(() => {
    const saved = localStorage.getItem('pet_incubator_eggs');
    return saved ? JSON.parse(saved) : [];
  });

  // Wardrobe Unlocked Clothes
  const [unlockedCosmetics, setUnlockedCosmetics] = useState<string[]>(() => {
    const saved = localStorage.getItem('pet_unlocked_cosmetics');
    return saved ? JSON.parse(saved) : ['none', 'default'];
  });

  // Consumables in Backpack
  const [backpackItems, setBackpackItems] = useState<{ [key: string]: number }>(() => {
    const saved = localStorage.getItem('pet_backpack_items');
    return saved ? JSON.parse(saved) : { can: 3, soap: 3, toy: 3, energy: 1, medicine: 1 };
  });

  // Inner-pet View controls
  const [petInnerTab, setPetInnerTab] = useState<'care' | 'attributes' | 'combat'>('care');
  const [currentDresserCategory, setCurrentDresserCategory] = useState<'headwear' | 'clothing' | 'collar' | 'effect' | 'background'>('headwear');
  const [hatchingResultPet, setHatchingResultPet] = useState<OwnedPet | null>(null);

  // Auto Combat State
  const [combatLogs, setCombatLogs] = useState<string[]>([]);
  const [combatActive, setCombatActive] = useState<boolean>(false);
  const [combatOpponent, setCombatOpponent] = useState<{ name: string; emoji: string; level: number; hpMax: number; hpCurrent: number; str: number; agi: number; int: number; vit: number; luk: number; } | null>(null);
  const [combatHpPlayer, setCombatHpPlayer] = useState<number>(100);
  const [combatHpMaxPlayer, setCombatHpMaxPlayer] = useState<number>(100);

  // Sync Primitive States to backwards compatibility pointers
  const activePet = ownedPets.find(p => p.id === activePetId) || ownedPets[0];

  const [petName, setPetName] = useState<string>(activePet?.name || '波奇酱');
  const [petHunger, setPetHunger] = useState<number>(activePet?.hunger ?? 60);
  const [petHygiene, setPetHygiene] = useState<number>(activePet?.hygiene ?? 60);
  const [petAffection, setPetAffection] = useState<number>(activePet?.affection ?? 60);
  const [petLevel, setPetLevel] = useState<number>(activePet?.level ?? 1);
  const [petXP, setPetXP] = useState<number>(activePet?.xp ?? 0);

  const lastActivePetIdRef = useRef<string>(activePetId);

  // Local effect sync loops
  useEffect(() => {
    localStorage.setItem('pet_owned_list', JSON.stringify(ownedPets));
  }, [ownedPets]);

  useEffect(() => {
    localStorage.setItem('pet_active_id', activePetId);
  }, [activePetId]);

  useEffect(() => {
    localStorage.setItem('pet_incubator_eggs', JSON.stringify(incubatorEggs));
  }, [incubatorEggs]);

  useEffect(() => {
    localStorage.setItem('pet_unlocked_cosmetics', JSON.stringify(unlockedCosmetics));
  }, [unlockedCosmetics]);

  useEffect(() => {
    localStorage.setItem('pet_backpack_items', JSON.stringify(backpackItems));
  }, [backpackItems]);

  // Handle active pet swap synchronization
  useEffect(() => {
    const active = ownedPets.find(p => p.id === activePetId);
    if (active) {
      setPetName(active.name);
      setPetHunger(active.hunger);
      setPetHygiene(active.hygiene);
      setPetAffection(active.affection);
      setPetLevel(active.level);
      setPetXP(active.xp);
    }
  }, [activePetId]);

  // Capture local state mutations and mirror into active pet in master array
  useEffect(() => {
    if (lastActivePetIdRef.current !== activePetId) {
      lastActivePetIdRef.current = activePetId;
      return;
    }

    setOwnedPets(prev => {
      const idx = prev.findIndex(p => p.id === activePetId);
      if (idx !== -1) {
        const current = prev[idx];
        if (
          current.name !== petName ||
          current.hunger !== petHunger ||
          current.hygiene !== petHygiene ||
          current.affection !== petAffection ||
          current.level !== petLevel ||
          current.xp !== petXP
        ) {
          const updated = [...prev];
          updated[idx] = {
            ...current,
            name: petName,
            hunger: petHunger,
            hygiene: petHygiene,
            affection: petAffection,
            level: petLevel,
            xp: petXP
          };
          return updated;
        }
      }
      return prev;
    });
  }, [petName, petHunger, petHygiene, petAffection, petLevel, petXP, activePetId]);

  // Incubator decrement timer effect
  useEffect(() => {
    const timer = setInterval(() => {
      setIncubatorEggs(prev => {
        if (prev.length === 0) return prev;
        return prev.map(egg => {
          if (egg.status === 'hatching') {
            const nextTime = Math.max(0, egg.timeLeft - 1);
            return {
              ...egg,
              timeLeft: nextTime,
              status: nextTime <= 0 ? 'ready' : 'hatching'
            };
          }
          return egg;
        });
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [petLogs, setPetLogs] = useState<string[]>(() => {
    const saved = localStorage.getItem('pet_logs');
    return saved ? JSON.parse(saved) : ["🎉 电子宠物入住机器成功！它看起来有点饿，快去打弹珠赚取 🎟️ 点卡喂养它吧！"];
  });
  
  const [bet, setBet] = useState<number>(5);
  const [lockedInitialBet, setLockedInitialBet] = useState<number>(5);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [multiplierMode, setMultiplierMode] = useState<number>(4); // 2, 4, 6, 8, 10
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  
  // Plunger state
  const [plungerPull, setPlungerPull] = useState<number>(0); // 0 to 50px
  const [isCharging, setIsCharging] = useState<boolean>(false);
  
  const [stats, setStats] = useState<Stats>(() => {
    const saved = localStorage.getItem('marbles_stats');
    if (saved) return JSON.parse(saved);
    return {
      totalBets: 0,
      totalWon: 0,
      totalLost: 0,
      maxMultiplierHit: 0,
      maxCoinsWon: 0,
      totalSpins: 0,
      bumperHits: 0
    };
  });

  const [achievements, setAchievements] = useState<Achievement[]>(() => {
    const saved = localStorage.getItem('marbles_achievements');
    const defaultAchievements: Achievement[] = [
      { id: 'first_launch', title: '初试身手', desc: '发射首枚物理弹珠', unlocked: false, type: 'shoot' },
      { id: 'heavy_stake', title: '豪赌巨头', desc: '单局投入超过100颗弹珠', unlocked: false, type: 'roller' },
      { id: 'mid_win', title: '黄金翻倍', desc: '落入 6倍 或以上奖励槽', unlocked: false, type: 'multiplier' },
      { id: 'jackpot_ten', title: '命运十倍', desc: '成功命中 10倍 终极奖励槽', unlocked: false, type: 'multiplier' },
      { id: 'tycoon', title: '千珠大亨', desc: '拥有累积超过 1000 颗弹珠', unlocked: false, type: 'rich' },
      { id: 'comeback', title: '绝地反击', desc: '在剩余弹珠低于 15 颗时成功猜中并赢回奖励', unlocked: false, type: 'recovery' },
      { id: 'card_collector', title: '集卡大师', desc: '单局获得 3 张 or 以上的 🎟️ 积分卡', unlocked: false, type: 'cards' },
      { id: 'pet_levelup', title: '初现锋芒', desc: '电子宠物等级达到 3 级 (形态进化)', unlocked: false, type: 'recovery' },
      { id: 'pet_perfect', title: '皇家护理', desc: '宠物的饱食、清洁与亲密度属性全达到 100', unlocked: false, type: 'recovery' }
    ];
    if (saved) {
      try {
        const loaded: Achievement[] = JSON.parse(saved);
        const merged = [...loaded];
        defaultAchievements.forEach(def => {
          if (!merged.some(m => m.id === def.id)) {
            merged.push(def);
          }
        });
        return merged;
      } catch (e) {
        return defaultAchievements;
      }
    }
    return defaultAchievements;
  });

  // Result overlay message
  const [recentResult, setRecentResult] = useState<{
    won: boolean;
    coins: number;
    multiplier: number;
    slot: number;
    cardsAwarded?: number;
  } | null>(null);

  // References
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const physicsBallRef = useRef<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    active: boolean;
    captured: boolean;
    bounceCount: number;
  } | null>(null);

  const particlesRef = useRef<Particle[]>([]);
  const floatingTextsRef = useRef<FloatingText[]>([]);
  const screenShakeRef = useRef<number>(0);
  
  // Peg Board layout setup
  const pegsRef = useRef<Peg[]>([]);
  const bumpersRef = useRef<Bumper[]>([]);
  const dividerCapsRef = useRef<Peg[]>([]); 
  
  // Sound controls
  useEffect(() => {
    sound.toggleSound(soundEnabled);
  }, [soundEnabled]);

  // Sync state with localStorage
  useEffect(() => {
    localStorage.setItem('marbles_count', marbles.toString());
  }, [marbles]);

  useEffect(() => {
    localStorage.setItem('marbles_session_score', sessionScore.toString());
  }, [sessionScore]);

  useEffect(() => {
    localStorage.setItem('marbles_score_cards', scoreCards.toString());
  }, [scoreCards]);

  useEffect(() => {
    localStorage.setItem('marbles_stats', JSON.stringify(stats));
  }, [stats]);

  useEffect(() => {
    localStorage.setItem('marbles_achievements', JSON.stringify(achievements));
  }, [achievements]);

  useEffect(() => {
    localStorage.setItem('pet_name', petName);
  }, [petName]);

  useEffect(() => {
    localStorage.setItem('pet_hunger', petHunger.toString());
  }, [petHunger]);

  useEffect(() => {
    localStorage.setItem('pet_hygiene', petHygiene.toString());
  }, [petHygiene]);

  useEffect(() => {
    localStorage.setItem('pet_affection', petAffection.toString());
  }, [petAffection]);

  useEffect(() => {
    localStorage.setItem('pet_level', petLevel.toString());
  }, [petLevel]);

  useEffect(() => {
    localStorage.setItem('pet_xp', petXP.toString());
  }, [petXP]);

  useEffect(() => {
    localStorage.setItem('pet_logs', JSON.stringify(petLogs));
  }, [petLogs]);

  // Pet passive stat decay over time (every 45s, hunger & hygiene & play decrease by 1)
  useEffect(() => {
    const timer = setInterval(() => {
      setPetHunger(prev => Math.max(0, prev - 1));
      setPetHygiene(prev => Math.max(0, prev - 1));
      setPetAffection(prev => Math.max(0, prev - 1));
    }, 45000);
    return () => clearInterval(timer);
  }, []);

  // Active slots indicator
  const getLitSlotsByMode = (mode: number): number[] => {
    switch (mode) {
      case 2:
        return [4, 5, 6, 7];
      case 4:
        return [3, 5, 8];
      case 6:
        return [2, 9];
      case 8:
        return [1, 10];
      case 10:
        return [0, 11];
      default:
        return [4, 5, 6, 7];
    }
  };

  const activeLitSlots = hasStarted ? getLitSlotsByMode(multiplierMode) : [];

  // Initialize board layouts
  useEffect(() => {
    const pegs: Peg[] = [];
    const rows = 7;
    const rowYStart = 110;
    const rowHeight = 38;

    for (let r = 0; r < rows; r++) {
      const y = rowYStart + r * rowHeight;
      // Stagger
      const count = r % 2 === 0 ? 5 : 6;
      const xStart = r % 2 === 0 ? 40 : 25;
      const spacing = 58;
      
      for (let i = 0; i < count; i++) {
        const x = xStart + i * spacing;
        if (x < PLAYFIELD_WIDTH - 10) {
          pegs.push({
            x,
            y,
            radius: 4,
            lastHit: 0
          });
        }
      }
    }
    pegsRef.current = pegs;

    // Define 3 glossy circular bumpers
    bumpersRef.current = [
      { x: 95, y: 170, radius: 18, label: 'BUMP', color: '#ff4d80', lastHit: 0 },
      { x: 235, y: 170, radius: 18, label: 'BUMP', color: '#ff4d80', lastHit: 0 },
      { x: 165, y: 280, radius: 22, label: 'BONUS', color: '#00d4ff', lastHit: 0 }
    ];

    // Slots divider caps
    const caps: Peg[] = [];
    const slotWidth = PLAYFIELD_WIDTH / 12;
    for (let i = 1; i <= 11; i++) {
      caps.push({
        x: i * slotWidth,
        y: 440,
        radius: 3,
        lastHit: 0
      });
    }
    dividerCapsRef.current = caps;
  }, []);

  // Frame paint pipeline loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const gameLoop = () => {
      updatePhysics();
      render(ctx);
      animId = requestAnimationFrame(gameLoop);
    };

    gameLoop();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [multiplierMode, isPlaying, hasStarted]);

  // Achievement unlock trigger
  const triggerUnlockAchievement = (id: string) => {
    setAchievements(prev => {
      const target = prev.find(a => a.id === id);
      if (target && !target.unlocked) {
        sound.playWin(true);
        spawnFloatingText(160, 160, "🏆 成就解锁: " + target.title, "#ffd700");
        return prev.map(a => a.id === id ? { ...a, unlocked: true } : a);
      }
      return prev;
    });
  };

  // Keyboard spaces charge support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isPlaying) {
        e.preventDefault();
        if (!hasStarted) {
          handleStartGame();
          return;
        }
        if (!isCharging) {
          setIsCharging(true);
          setPlungerPull(0);
          sound.playClick();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && isCharging) {
        e.preventDefault();
        triggerLaunch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isPlaying, isCharging, plungerPull, marbles, bet, multiplierMode, hasStarted]);

  useEffect(() => {
    let interval: number;
    if (isCharging) {
      interval = window.setInterval(() => {
        setPlungerPull(p => {
          if (p >= 50) return 50; 
          return p + 2;
        });
      }, 20);
    }
    return () => clearInterval(interval);
  }, [isCharging]);

  // Physics mechanics
  const updatePhysics = () => {
    const ball = physicsBallRef.current;
    if (!ball || !ball.active) return;

    // Apply gravity
    ball.vy += GRAVITY;
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Active spark trails based on velocity
    if (Math.abs(ball.vx) + Math.abs(ball.vy) > 1.2) {
      spawnSparkTrail(ball.x, ball.y);
    }

    // Lane and limits boundaries 
    const dividingWallX = PLAYFIELD_WIDTH;

    if (ball.vx > 0 && ball.x < dividingWallX && ball.x + ball.vx > dividingWallX - BALL_RADIUS) {
      if (ball.y >= 90) {
        ball.x = dividingWallX - BALL_RADIUS;
        ball.vx = -ball.vx * BOUNCE_RESTITUTION;
        sound.playPeg();
      }
    }

    // Frame left limit
    if (ball.x < BALL_RADIUS) {
      ball.x = BALL_RADIUS;
      ball.vx = -ball.vx * BOUNCE_RESTITUTION;
      sound.playPeg();
    }

    // Frame right limit
    if (ball.x > CANVAS_WIDTH - BALL_RADIUS) {
      ball.x = CANVAS_WIDTH - BALL_RADIUS;
      ball.vx = -ball.vx * BOUNCE_RESTITUTION;
      sound.playPeg();
    }

    // Bottom out
    if (ball.y >= CANVAS_HEIGHT - BALL_RADIUS - 12) {
      if (!ball.captured) {
        ball.captured = true;
        evaluateSlotLanding(ball.x);
      }
    }

    // Top vault curve barrier
    if (ball.y < 120) {
      const cx = 172.5;
      const cy = 120;
      const R = 172.5; 

      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist > R - BALL_RADIUS) {
        const nx = -dx / dist;
        const ny = -dy / dist;

        ball.x = cx - nx * (R - BALL_RADIUS);
        ball.y = cy - ny * (R - BALL_RADIUS);

        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.65;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.65;
        sound.playPeg();
      }
    }

    // Launch base gate support
    if (ball.x >= dividingWallX) {
      if (ball.y >= INITIAL_BALL_Y && ball.vy > 0) {
        ball.y = INITIAL_BALL_Y;
        ball.vy = 0;
        ball.vx = 0;
        ball.active = false;
        setIsPlaying(false);
        sound.playLose();
        spawnFloatingText(INITIAL_BALL_X, 420, "力度不足! 请重试", "#ff3b30");
        return;
      }
    }

    // Peg bounce loops
    pegsRef.current.forEach(peg => {
      const dx = ball.x - peg.x;
      const dy = ball.y - peg.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = BALL_RADIUS + peg.radius;

      if (dist < minDist) {
        peg.lastHit = Date.now();
        ball.bounceCount += 1;

        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = peg.x + nx * minDist;
        ball.y = peg.y + ny * minDist;

        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * BOUNCE_RESTITUTION;
        ball.vy = (ball.vy - 2 * dot * ny) * BOUNCE_RESTITUTION;

        // Apply micro chaos path modifiers
        ball.vx += (Math.random() - 0.5) * 0.35;
        ball.vy += (Math.random() - 0.5) * 0.15;

        sound.playPeg();
        spawnSparks(peg.x, peg.y, '#e8bbb4', 4);
      }
    });

    // Division boundaries tops
    dividerCapsRef.current.forEach(cap => {
      const dx = ball.x - cap.x;
      const dy = ball.y - cap.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = BALL_RADIUS + cap.radius;

      if (dist < minDist) {
        cap.lastHit = Date.now();
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = cap.x + nx * minDist;
        ball.y = cap.y + ny * minDist;

        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.7;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.7;
        sound.playPeg();
        spawnSparks(cap.x, cap.y, '#ffd700', 3);
      }
    });

    // Dividers vertical boards
    const slotWidth = PLAYFIELD_WIDTH / 12;
    if (ball.y >= 440) {
      for (let i = 1; i <= 11; i++) {
        const wallX = i * slotWidth;
        if (Math.abs(ball.x - wallX) < BALL_RADIUS) {
          ball.x = ball.x < wallX ? wallX - BALL_RADIUS : wallX + BALL_RADIUS;
          ball.vx = -ball.vx * 0.48;
          sound.playPeg();
        }
      }
    }

    // Active bumper push boosts
    bumpersRef.current.forEach(bumper => {
      const dx = ball.x - bumper.x;
      const dy = ball.y - bumper.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = BALL_RADIUS + bumper.radius;

      if (dist < minDist) {
        bumper.lastHit = Date.now();
        screenShakeRef.current = 5;

        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = bumper.x + nx * minDist;
        ball.y = bumper.y + ny * minDist;

        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * BUMPER_PUSH;
        ball.vy = (ball.vy - 2 * dot * ny) * BUMPER_PUSH;

        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        if (speed > 15) {
          ball.vx = (ball.vx / speed) * 15;
          ball.vy = (ball.vy / speed) * 15;
        }

        sound.playBumper();
        setStats(prev => ({ ...prev, bumperHits: prev.bumperHits + 1 }));
        spawnSparks(bumper.x + nx * bumper.radius, bumper.y + ny * bumper.radius, bumper.color, 10, true);
        spawnFloatingText(bumper.x, bumper.y - 12, "💥 BUMP!", bumper.color);
      }
    });
  };

  // Spark Generator helper
  const spawnSparks = (x: number, y: number, color: string, count: number, isSuper: boolean = false) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = isSuper ? (2 + Math.random() * 4) : (1 + Math.random() * 2.5);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: isSuper ? (2 + Math.random() * 2.5) : (1 + Math.random() * 1.5),
        alpha: 1.0,
        decay: 0.02 + Math.random() * 0.035,
        isStar: isSuper && Math.random() > 0.4
      });
    }
  };

  const spawnSparkTrail = (x: number, y: number) => {
    particlesRef.current.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      color: 'rgba(255, 114, 182, 0.45)', // adorable pink trails
      size: 1.5,
      alpha: 0.65,
      decay: 0.05
    });
  };

  const spawnFloatingText = (x: number, y: number, text: string, color: string) => {
    floatingTextsRef.current.push({
      id: Date.now() + Math.random(),
      x,
      y,
      text,
      color,
      alpha: 1.0,
      speedY: -0.6 - Math.random() * 0.4
    });
  };

  const handleStartGame = () => {
    if (isPlaying) return;
    if (bet < 5) {
      sound.playLose();
      spawnFloatingText(190, 240, "最少投入 5 颗弹珠才能开始！", "#ff4d80");
      return;
    }
    if (marbles < bet) {
      sound.playLose();
      spawnFloatingText(190, 240, "余球不足，请先补给！", "#ff4d80");
      return;
    }
    
    // Pick random multiplier mode [2, 4, 6, 8, 10]
    const multipliers = [2, 4, 6, 8, 10];
    const rolled = multipliers[Math.floor(Math.random() * multipliers.length)];
    setMultiplierMode(rolled);
    setLockedInitialBet(bet);
    setHasStarted(true);
    setRecentResult(null);

    sound.playWin(false);
    spawnFloatingText(190, 230, `🎰 抽取倍率: ${rolled}倍! 🎰`, "#ff5e80");
    spawnSparks(190, 230, "#ffd700", 18, true);
  };

  // Launcher action 
  const triggerLaunch = () => {
    if (isPlaying) return;
    if (!hasStarted) {
      sound.playLose();
      spawnFloatingText(INITIAL_BALL_X - 60, 420, "请先开始游戏生成倍率！", "#ff4d80");
      setIsCharging(false);
      setPlungerPull(0);
      return;
    }
    
    if (marbles < bet) {
      sound.playLose();
      spawnFloatingText(INITIAL_BALL_X - 10, 420, "余额不足!", "#ff4d80");
      setIsCharging(false);
      setPlungerPull(0);
      return;
    }

    setRecentResult(null);
    setIsPlaying(true);
    setIsCharging(false);

    // Deduct coins
    setMarbles(prev => prev - bet);
    setLockedInitialBet(5); // Reset for next turn
    setStats(prev => ({ ...prev, totalBets: prev.totalBets + bet, totalSpins: prev.totalSpins + 1 }));

    // Spend some pet stats on each game launch (slight hunger/hygiene/affection decay)
    setPetHunger(prev => Math.max(0, prev - 2));
    setPetHygiene(prev => Math.max(0, prev - 1.5));
    setPetAffection(prev => Math.max(0, prev - 1));

    const powerScale = plungerPull / 50; // 0 to 1
    const speed = 7.0 + powerScale * 13.0; // speed limits 7 to 20

    physicsBallRef.current = {
      x: INITIAL_BALL_X,
      y: INITIAL_BALL_Y,
      vx: -0.35 - Math.random() * 0.4,
      vy: -speed,
      active: true,
      captured: false,
      bounceCount: 0
    };

    sound.playClick();
    triggerUnlockAchievement('first_launch');

    if (bet >= 100) {
      triggerUnlockAchievement('heavy_stake');
    }

    // Recoil mechanical recoil spring trigger
    let recoilTicks = 0;
    const recoilInterval = setInterval(() => {
      setPlungerPull(p => {
        const next = p - 10;
        if (next <= 0) {
          clearInterval(recoilInterval);
          return 0;
        }
        return next;
      });
    }, 15);
  };

  const handleHoldButtonDown = () => {
    if (isPlaying) return;
    setIsCharging(true);
    setPlungerPull(0);
    sound.playClick();
  };

  const handleHoldButtonUp = () => {
    if (isCharging) {
      triggerLaunch();
    }
  };

  // evaluate slots drops
  const evaluateSlotLanding = (finalX: number) => {
    const slotWidth = PLAYFIELD_WIDTH / 12;
    let slotIndex = Math.floor(finalX / slotWidth);
    slotIndex = Math.max(0, Math.min(11, slotIndex));

    const isWinner = activeLitSlots.includes(slotIndex);
    let wonMarbles = 0;

    if (isWinner) {
      wonMarbles = bet * multiplierMode;
      sound.playWin(multiplierMode >= 8);
      
      const cardsAwarded = Math.floor(wonMarbles / 15);
      if (cardsAwarded > 0) {
        setScoreCards(prev => prev + cardsAwarded);
        if (cardsAwarded >= 3) {
          triggerUnlockAchievement('card_collector');
        }
      }

      setMarbles(prev => {
        const next = prev + wonMarbles;
        if (next >= 1000) {
          triggerUnlockAchievement('tycoon');
        }
        return next;
      });

      // Update score metric
      setSessionScore(prev => prev + wonMarbles);

      setStats(prev => ({
        ...prev,
        totalWon: prev.totalWon + wonMarbles,
        maxMultiplierHit: Math.max(prev.maxMultiplierHit, multiplierMode),
        maxCoinsWon: Math.max(prev.maxCoinsWon, wonMarbles)
      }));

      if (multiplierMode >= 6) {
        triggerUnlockAchievement('mid_win');
      }
      if (multiplierMode === 10) {
        triggerUnlockAchievement('jackpot_ten');
      }

      if (marbles - bet < 15) {
        triggerUnlockAchievement('comeback');
      }

      spawnSparks(finalX, 500, '#ffd700', 20, true);
      spawnFloatingText(finalX, 480, `✨ 命中! +${wonMarbles} ✨`, '#ffd700');
      
      if (cardsAwarded > 0) {
        setTimeout(() => {
          spawnFloatingText(finalX, 435, `🎟️ 获得 +${cardsAwarded} 张积分卡!`, '#00fada');
        }, 320);
      }
      
      setRecentResult({
        won: true,
        coins: wonMarbles,
        multiplier: multiplierMode,
        slot: slotIndex + 1,
        cardsAwarded: cardsAwarded
      });
    } else {
      spawnSparks(finalX, 500, '#ff3b30', 8);
      spawnFloatingText(finalX, 480, `未亮灯 0x`, '#ff4d80');

      setRecentResult({
        won: false,
        coins: 0,
        multiplier: 0,
        slot: slotIndex + 1
      });
    }

    setTimeout(() => {
      setIsPlaying(false);
      setHasStarted(false);
      physicsBallRef.current = null;
    }, 1200);
  };

  const handleResetGame = () => {
    if (window.confirm("确定要重置当前所有的弹珠数据、成绩、宠物和成就状态吗？")) {
      setMarbles(500);
      setSessionScore(0);
      setScoreCards(0);
      setBet(5);
      setLockedInitialBet(5);
      setHasStarted(false);
      setPetHunger(60);
      setPetHygiene(60);
      setPetAffection(60);
      setPetLevel(1);
      setPetXP(0);
      setPetName('波奇酱');
      setPetLogs(["🎉 电子宠物入住机器成功！它看起来有点饿，快去打弹珠赚取 🎟️ 点卡喂养它吧！"]);
      setStats({
        totalBets: 0,
        totalWon: 0,
        totalLost: 0,
        maxMultiplierHit: 0,
        maxCoinsWon: 0,
        totalSpins: 0,
        bumperHits: 0
      });
      setAchievements([
        { id: 'first_launch', title: '初试身手', desc: '发射首枚物理弹珠', unlocked: false, type: 'shoot' },
        { id: 'heavy_stake', title: '豪赌巨头', desc: '单局投入超过100颗弹珠', unlocked: false, type: 'roller' },
        { id: 'mid_win', title: '黄金翻倍', desc: '落入 6倍 或以上奖励槽', unlocked: false, type: 'multiplier' },
        { id: 'jackpot_ten', title: '命运十倍', desc: '成功命中 10倍 终极奖励槽', unlocked: false, type: 'multiplier' },
        { id: 'tycoon', title: '千珠大亨', desc: '拥有累积超过 1000 颗弹珠', unlocked: false, type: 'rich' },
        { id: 'comeback', title: '绝地反击', desc: '在剩余弹珠低于 15 颗时成功猜中并赢回奖励', unlocked: false, type: 'recovery' },
        { id: 'card_collector', title: '集卡大师', desc: '单局获得 3 张 or 以上的 🎟️ 积分卡', unlocked: false, type: 'cards' },
        { id: 'pet_levelup', title: '初现锋芒', desc: '电子宠物等级达到 3 级 (形态进化)', unlocked: false, type: 'recovery' },
        { id: 'pet_perfect', title: '皇家护理', desc: '宠物的饱食、清洁与亲密度属性全达到 100', unlocked: false, type: 'recovery' }
      ]);
      localStorage.clear();
      sound.playClick();
    }
  };

  // Pet action triggers
  const addPetLog = (msg: string) => {
    setPetLogs(prev => [msg, ...prev.slice(0, 15)]);
  };

  const renderPetWithOutfits = (pet: OwnedPet) => {
    const t = PET_TEMPLATES.find(x => x.id === pet.templateId);
    const petEmoji = t ? t.emoji : '🐱';
    
    // Find outfit item objects
    const head = COSMETIC_ITEMS.find(x => x.id === pet.headwear);
    const cloth = COSMETIC_ITEMS.find(x => x.id === pet.clothing);
    const colVal = COSMETIC_ITEMS.find(x => x.id === pet.collar);
    const eff = COSMETIC_ITEMS.find(x => x.id === pet.effect);
    
    return (
      <div className="relative flex flex-col items-center justify-center w-28 h-28 select-none">
        {/* Background Effect layer */}
        {eff && (
          <div className="absolute inset-0 flex items-center justify-center text-4xl animate-pulse scale-125 z-0 select-none opacity-80">
            {eff.emoji}
          </div>
        )}
        
        {/* Underlay / Clothing back */}
        {cloth && ['cape'].includes(cloth.id) && (
          <span className="absolute text-5xl z-10 translate-y-2 select-none">{cloth.emoji}</span>
        )}
        
        {/* Pet Core Emoji body */}
        <span className="text-6xl z-20 select-none drop-shadow-md filter">{petEmoji}</span>
        
        {/* Overlay Headwear */}
        {head && (
          <span className="absolute text-4xl z-30 -translate-y-7 -translate-x-1 select-none animate-bounce-slow">
            {head.emoji}
          </span>
        )}
        
        {/* Overlay Clothing (front aprons/armor) */}
        {cloth && !['cape'].includes(cloth.id) && (
          <span className="absolute text-4xl z-30 translate-y-3 select-none">{cloth.emoji}</span>
        )}
        
        {/* Overlay Collar */}
        {colVal && (
          <span className="absolute text-2xl z-35 translate-y-4 -translate-x-4 select-none mr-2">{colVal.emoji}</span>
        )}
      </div>
    );
  };

  const getPetCombatPower = (pet: OwnedPet): number => {
    const rawPower = pet.str * 1.2 + pet.agi * 1.1 + pet.int * 1.1 + pet.vit * 1.0 + pet.luk * 0.8;
    const levelBonus = pet.level * 5;
    const charmBonus = pet.charm * 0.5;
    return Math.round(rawPower + levelBonus + charmBonus);
  };

  const handleFeedPet = () => {
    if (backpackItems.can > 0) {
      setBackpackItems(prev => ({ ...prev, can: prev.can - 1 }));
      setPetHunger(prev => Math.min(100, prev + 25));
      setPetMood('eating');
      handleGainPetXP(8);
      sound.playClick();
      addPetLog(`🥫 喂食：消耗了背包里的 1 个高级罐头！${petName} 的饱食度增加 (+25)，XP +8`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else if (scoreCards >= 1) {
      setScoreCards(prev => prev - 1);
      setPetHunger(prev => Math.min(100, prev + 25));
      setPetMood('eating');
      handleGainPetXP(10);
      sound.playClick();
      addPetLog(`🥫 喂食：扣除 1 点卡 🎟️ 直接喂食罐头！${petName} 饱食度增加 (+25)，XP +10`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else {
      sound.playLose();
      spawnFloatingText(200, 300, "缺乏罐头和点卡！", "#ff4d80");
    }
  };

  const handleWashPet = () => {
    if (backpackItems.soap > 0) {
      setBackpackItems(prev => ({ ...prev, soap: prev.soap - 1 }));
      setPetHygiene(prev => Math.min(100, prev + 25));
      setPetMood('bathing');
      handleGainPetXP(8);
      sound.playClick();
      addPetLog(`🧼 清洁：消耗了 1 个香皂！${petName} 舒舒服服地洗了个热水澡 (+25)，XP +8`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else if (scoreCards >= 1) {
      setScoreCards(prev => prev - 1);
      setPetHygiene(prev => Math.min(100, prev + 25));
      setPetMood('bathing');
      handleGainPetXP(10);
      sound.playClick();
      addPetLog(`🧼 清洁：扣除 1 点卡 🎟️ 泡热水澡！${petName} 清洁度增加 (+25)，XP +10`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else {
      sound.playLose();
      spawnFloatingText(200, 300, "缺乏清洁工具和点卡！", "#ff4d80");
    }
  };

  const handlePlayWithPet = () => {
    if (backpackItems.toy > 0) {
      setBackpackItems(prev => ({ ...prev, toy: prev.toy - 1 }));
      setPetAffection(prev => Math.min(100, prev + 25));
      setPetMood('playing');
      handleGainPetXP(8);
      sound.playClick();
      addPetLog(`🧶 玩耍：拿出背包里的 1 个毛线玩具球陪 ${petName} 互动玩耍 (+25)，XP +8`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else if (scoreCards >= 1) {
      setScoreCards(prev => prev - 1);
      setPetAffection(prev => Math.min(100, prev + 25));
      setPetMood('playing');
      handleGainPetXP(10);
      sound.playClick();
      addPetLog(`🧶 玩耍：扣除 1 点卡 🎟️ 进行投影玩耍！${petName} 亲密度增加 (+25)，XP +10`);
      setTimeout(() => setPetMood('idle'), 2000);
      checkPerfectPet();
    } else {
      sound.playLose();
      spawnFloatingText(200, 300, "缺乏玩具和点卡！", "#ff4d80");
    }
  };

  const handleSnackPet = () => {
    if (scoreCards < 3) {
      sound.playLose();
      spawnFloatingText(200, 300, "需要 3 张积分卡！🎫", "#ff4d80");
      return;
    }
    setScoreCards(prev => prev - 3);
    setPetHunger(prev => Math.min(100, prev + 15));
    setPetHygiene(prev => Math.min(100, prev + 15));
    setPetAffection(prev => Math.min(100, prev + 30));
    setPetMood('playing');
    handleGainPetXP(30);
    sound.playClick();
    addPetLog(`👑 赏赐了 ${petName} 皇家豪华套餐！温饱值与亲密度全面满溢，XP +30!`);
    setTimeout(() => setPetMood('idle'), 2000);
    checkPerfectPet();
  };

  const handleUseEnergyElixir = () => {
    if (backpackItems.energy > 0) {
      setBackpackItems(prev => ({ ...prev, energy: prev.energy - 1 }));
      setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, stamina: Math.min(100, p.stamina + 50) } : p));
      sound.playClick();
      addPetLog(`🧪 药剂：给 ${petName} 喂服了 1 杯精力水，精力回复 50点！`);
      spawnFloatingText(200, 240, "精力增加 +50! ⚡", "#ffd700");
    } else if (scoreCards >= 2) {
      setScoreCards(prev => prev - 2);
      setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, stamina: Math.min(100, p.stamina + 50) } : p));
      sound.playClick();
      addPetLog(`🧪 药剂：花费 2 点卡 🎟️ 购服精力药剂，精力增加 50点！`);
      spawnFloatingText(200, 240, "精力增加 +50! ⚡", "#ffd700");
    } else {
      sound.playLose();
      spawnFloatingText(200, 300, "点卡或药剂不足！", "#ff4d80");
    }
  };

  const handleUseMedicine = () => {
    if (backpackItems.medicine > 0) {
      setBackpackItems(prev => ({ ...prev, medicine: prev.medicine - 1 }));
      setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, health: Math.min(100, p.health + 40) } : p));
      sound.playClick();
      addPetLog(`💊 药膏：使用感冒理疗霜包裹了 ${petName} 爪子，健康度回复 40点！`);
      spawnFloatingText(200, 240, "健康值增加 +40! 🩺", "#66d59a");
    } else if (scoreCards >= 2) {
      setScoreCards(prev => prev - 2);
      setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, health: Math.min(100, p.health + 40) } : p));
      sound.playClick();
      addPetLog(`💊 药膏：扣除 2 点卡 🎟️ 直接注入纳米保护液，健康回复 40点！`);
      spawnFloatingText(200, 240, "健康值增加 +40! 🩺", "#66d59a");
    } else {
      sound.playLose();
      spawnFloatingText(200, 300, "药水和点卡不足！", "#ff4d80");
    }
  };

  const handleSleepPet = () => {
    setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, stamina: 100 } : p));
    sound.playWin(false);
    addPetLog(`💤 睡眠：${petName} 蜷缩在舒适软垫中睡起午觉。精力瞬间回满！`);
    spawnFloatingText(200, 240, "精力回满 ✦100%", "#ffea00");
  };

  const handleSwitchActivePet = (id: string) => {
    const target = ownedPets.find(p => p.id === id);
    if (target) {
      setActivePetId(id);
      sound.playClick();
      addPetLog(`🔄 你召唤了 ${target.name} 作为当前的互动主战宠！`);
    }
  };

  const handleGainPetXP = (amount: number) => {
    setPetXP(prev => {
      let nextXP = prev + amount;
      let curLevel = petLevel;
      const xpNeeded = curLevel * 20;
      if (nextXP >= xpNeeded) {
        nextXP -= xpNeeded;
        curLevel += 1;
        setPetLevel(curLevel);
        addPetLog(`✨ ⭐ 恭喜！${petName} 升级到等级 ${curLevel}！`);
        // Expand base attributes by 2/3 on leveling up
        setOwnedPets(pets => pets.map(p => {
          if (p.id === activePetId) {
            return {
              ...p,
              level: curLevel,
              xp: nextXP,
              str: p.str + 2,
              agi: p.agi + 2,
              int: p.int + 2,
              vit: p.vit + 2,
              luk: p.luk + 2
            };
          }
          return p;
        }));
        if (curLevel >= 3) {
          triggerUnlockAchievement('pet_levelup');
        }
      }
      return nextXP;
    });
  };

  const checkPerfectPet = () => {
    setTimeout(() => {
      setPetHunger(h => {
        setPetHygiene(hy => {
          setPetAffection(a => {
            if (h === 100 && hy === 100 && a === 100) {
              triggerUnlockAchievement('pet_perfect');
            }
            return a;
          });
          return hy;
        });
        return h;
      });
    }, 100);
  };

  // Training attributes (STR, AGI, INT, VIT, LUK)
  const handleTrainingAction = (attr: 'str' | 'agi' | 'int' | 'vit' | 'luk') => {
    if (activePet.stamina < 15) {
      sound.playLose();
      spawnFloatingText(200, 240, "精力不足! 需最少 15点 🔋", "#ff4d80");
      addPetLog(`⚠️ ${petName} 精力不足，无法进行刻苦训练。请先睡觉或购买精力水！`);
      return;
    }
    if (scoreCards < 1) {
      sound.playLose();
      spawnFloatingText(200, 240, "点卡不足 🎟️x1 !", "#ff4d80");
      return;
    }

    setScoreCards(prev => prev - 1);
    setOwnedPets(prev => prev.map(p => {
      if (p.id === activePetId) {
        const updatedAttr = p[attr] + 2;
        return {
          ...p,
          stamina: p.stamina - 15,
          [attr]: updatedAttr
        };
      }
      return p;
    }));
    
    // Grant XP
    handleGainPetXP(15);
    sound.playClick();
    
    let label = '';
    let emoji = '';
    if (attr === 'str') { label = '力量力量训练'; emoji = '💪'; }
    if (attr === 'agi') { label = '敏捷跑步训练'; emoji = '💨'; }
    if (attr === 'int') { label = '智力奥术速读解密'; emoji = '🧠'; }
    if (attr === 'vit') { label = '体力钢指俯卧撑'; emoji = '🧱'; }
    if (attr === 'luk') { label = '幸运祈福大典'; emoji = '🍀'; }

    addPetLog(`${emoji} 训练：${petName} 进行了 ${label}！${attr.toUpperCase()} +2，精力 -15，经验 +15`);
    spawnFloatingText(200, 240, `✨ ${emoji} ${attr.toUpperCase()} +2!`, '#00fada');
  };

  // Cosmetics buys & equips
  const handleBuyCosmetic = (id: string, price: number, bonus: number) => {
    if (scoreCards < price) {
      sound.playLose();
      spawnFloatingText(200, 240, `点卡不足，需要 🎟️x${price}!`, "#ff4d80");
      return;
    }
    setScoreCards(prev => prev - price);
    setUnlockedCosmetics(prev => [...prev, id]);
    sound.playWin(false);
    spawnFloatingText(200, 240, "解锁成功！🛍️", "#ffea00");
    addPetLog(`🛍️ 购买：你消耗了 ${price} 点卡 🎟️，终身解锁了酷炫配饰 "${id}"！`);
  };

  const handleEquipCosmetic = (category: 'headwear' | 'clothing' | 'collar' | 'effect' | 'background', itemId: string) => {
    setOwnedPets(prev => prev.map(p => {
      if (p.id === activePetId) {
        // Calculate Charm bonus from equipping
        const currentEquip = COSMETIC_ITEMS.find(x => x.id === itemId);
        const prevEquip = COSMETIC_ITEMS.find(x => x.id === p[category]);
        const addedCharm = (currentEquip?.charmBonus ?? 0) - (prevEquip?.charmBonus ?? 0);
        return {
          ...p,
          [category]: itemId,
          charm: Math.max(10, p.charm + addedCharm)
        };
      }
      return p;
    }));
    sound.playClick();
    addPetLog(`👕 装扮：${petName} 换上了最新的 "${itemId}" 穿戴特效！`);
  };

  // Buying general items
  const handleBuyConsumable = (key: 'can' | 'soap' | 'toy' | 'energy' | 'medicine', price: number) => {
    if (scoreCards < price) {
      sound.playLose();
      spawnFloatingText(200, 240, `缺少 ${price} 点卡 🎟️!`, "#ff4d80");
      return;
    }
    setScoreCards(prev => prev - price);
    setBackpackItems(prev => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1
    }));
    sound.playClick();
    spawnFloatingText(200, 240, "存入背包成功！", "#00ffc4");
    addPetLog(`🛒 商店：购买了 1 个 [${key}]！消耗 ${price} 点卡，已安全放入你的背包。`);
  };

  // Automated Battle Simulator
  const handleStartAutoBattle = (opponentId: string) => {
    const opp = OPPONENTS.find(x => x.id === opponentId);
    if (!opp) return;

    if (activePet.stamina < 20) {
      sound.playLose();
      spawnFloatingText(200, 240, "精力过低！需 20点 🔋", "#ff4d80");
      addPetLog(`⚠️ ${petName} 目前太累了，拒绝前往对决。请先带它睡觉恢复！`);
      return;
    }

    // Spend energy
    setOwnedPets(prev => prev.map(p => p.id === activePetId ? { ...p, stamina: p.stamina - 20 } : p));
    sound.playClick();

    setCombatActive(true);
    setCombatOpponent({
      name: opp.name,
      emoji: opp.emoji,
      level: opp.level,
      hpMax: opp.baseVit * 11 + opp.level * 20,
      hpCurrent: opp.baseVit * 11 + opp.level * 20,
      str: opp.baseStr,
      agi: opp.baseAgi,
      int: opp.baseInt,
      vit: opp.baseVit,
      luk: opp.baseLuk
    });

    const initPlayerHp = activePet.vit * 12 + activePet.level * 25;
    setCombatHpPlayer(initPlayerHp);
    setCombatHpMaxPlayer(initPlayerHp);

    setCombatLogs([
      "⚔️ 街机自动对决热烈打响！",
      `🏟️ 己方: Lv.${activePet.level} ${petName} [战力:${getPetCombatPower(activePet)}]`,
      `🏟️ 敌方: Lv.${opp.level} ${opp.name} [战力:${opp.baseStr * 1.5 + opp.baseVit * 2.0}]`,
      "=== 第 1 回合回合准备开始 ==="
    ]);

    let currPlayerHp = initPlayerHp;
    let currEnemyHp = opp.baseVit * 11 + opp.level * 20;

    let round = 1;
    const battleInterval = setInterval(() => {
      if (currPlayerHp <= 0 || currEnemyHp <= 0 || round >= 8) {
        clearInterval(battleInterval);
        
        const playerWon = currPlayerHp > currEnemyHp;
        if (playerWon) {
          sound.playWin(true);
          const pointsReward = opp.level >= 15 ? 4 : opp.level >= 5 ? 2 : 1;
          setScoreCards(prev => prev + pointsReward);
          handleGainPetXP(30);
          setCombatLogs(prev => [
            ...prev,
            `🏆 经过艰苦酣战，【${petName}】获得胜利！`,
            `🎁 胜利犒劳：得点卡 🎟️ +${pointsReward}，经验值 +30！`
          ]);
          addPetLog(`🎉 胜利战报：对战中击败了 ${opp.name}！获得点卡 +${pointsReward}，XP +30!`);
        } else {
          sound.playLose();
          handleGainPetXP(10);
          setCombatLogs(prev => [
            ...prev,
            `😭 非常遗憾，【${petName}】不敌对手惜败…`,
            "🎁 辛勤安慰奖：获得经验值 +10。"
          ]);
          addPetLog(`🥊 惜败战报：对战中遭到 ${opp.name} 击倒，仍获 +10 XP 以资鼓励。`);
        }
        
        setTimeout(() => setCombatActive(false), 2000);
        return;
      }

      // Calculate hits
      const playerSpeed = activePet.agi + (Math.random() * activePet.luk * 0.5);
      const enemySpeed = opp.baseAgi + (Math.random() * opp.baseLuk * 0.5);

      const nextLogs: string[] = [`🗡️的回合 Round ${round}:`];

      if (playerSpeed >= enemySpeed) {
        // Player strikes first
        const isCrit = Math.random() * 100 < activePet.luk;
        const skillMult = (Math.random() * 100 < activePet.int) ? 1.5 : 1.0;
        let pDmg = Math.round((activePet.str * 1.1 + activePet.level * 1.5) * skillMult * (isCrit ? 1.8 : 1.0));
        pDmg = Math.max(3, pDmg - Math.round(opp.baseVit * 0.4));
        currEnemyHp = Math.max(0, currEnemyHp - pDmg);
        
        nextLogs.push(`✦ [${petName}] ${skillMult > 1 ? '💥 施放奥术冲击！' : '🐾 撞击'} ${isCrit ? '💀 暴击！' : ''}对敌方造成 ${pDmg} 伤害！`);
        
        if (currEnemyHp > 0) {
          let eDmg = Math.round((opp.baseStr * 1.0 + opp.level * 1.2) * (Math.random() < 0.15 ? 1.5 : 1.0));
          eDmg = Math.max(2, eDmg - Math.round(activePet.vit * 0.4));
          currPlayerHp = Math.max(0, currPlayerHp - eDmg);
          nextLogs.push(`✦ [${opp.name}] 撕咬，造成了 ${eDmg} 伤害！`);
        }
      } else {
        // Enemy strikes first
        let eDmg = Math.round((opp.baseStr * 1.0 + opp.level * 1.2) * (Math.random() < 0.15 ? 1.5 : 1.0));
        eDmg = Math.max(2, eDmg - Math.round(activePet.vit * 0.4));
        currPlayerHp = Math.max(0, currPlayerHp - eDmg);
        nextLogs.push(`✦ [${opp.name}] 突袭造成了 ${eDmg} 物理伤害！`);

        if (currPlayerHp > 0) {
          const isCrit = Math.random() * 100 < activePet.luk;
          const skillMult = (Math.random() * 100 < activePet.int) ? 1.5 : 1.0;
          let pDmg = Math.round((activePet.str * 1.1 + activePet.level * 1.5) * skillMult * (isCrit ? 1.8 : 1.0));
          pDmg = Math.max(3, pDmg - Math.round(opp.baseVit * 0.4));
          currEnemyHp = Math.max(0, currEnemyHp - pDmg);
          nextLogs.push(`✦ [${petName}] ${skillMult > 1 ? '🔥 爆烈爪！' : '🐾 打耳光'} ${isCrit ? '🔥 致命一击！' : ''}造成 ${pDmg} 伤害！`);
        }
      }

      setCombatHpPlayer(currPlayerHp);
      setCombatOpponent(prev => prev ? { ...prev, hpCurrent: currEnemyHp } : null);
      setCombatLogs(prev => [...prev, ...nextLogs]);
      round++;
    }, 1200);
  };

  const handleBuyEgg = (type: 'common' | 'rare' | 'neon') => {
    const cost = { common: 5, rare: 8, neon: 12 }[type];
    const hatchTime = { common: 15, rare: 30, neon: 45 }[type];
    
    if (scoreCards < cost) {
      sound.playLose();
      spawnFloatingText(200, 240, `缺少 ${cost} 点卡 🎟️!`, "#ff4d80");
      return;
    }
    
    if (incubatorEggs.length >= 3) {
      sound.playLose();
      spawnFloatingText(200, 240, "温箱插槽已满！❌", "#ff4d80");
      return;
    }

    setScoreCards(prev => prev - cost);
    const newEgg: IncubatorSlot = {
      id: 'egg_' + Date.now(),
      eggType: type,
      timeLeft: hatchTime,
      totalTime: hatchTime,
      status: 'hatching'
    };
    setIncubatorEggs(prev => [...prev, newEgg]);
    sound.playClick();
    spawnFloatingText(200, 240, "蛋卵放入孵化室！🥚", "#00fada");
    addPetLog(`🥚 孵化：购入了一枚【${type === 'neon' ? '闪耀霓虹蛋' : type === 'rare' ? '珍稀炫彩蛋' : '普通萌宠蛋'}】并推入恒温仓！`);
  };

  const handleClaimHatchedEgg = (eggId: string) => {
    const slot = incubatorEggs.find(x => x.id === eggId);
    if (!slot || slot.status !== 'ready') return;
    
    // Choose random template with weights
    let pool: typeof PET_TEMPLATES = [];
    if (slot.eggType === 'neon') {
      const r = Math.random() * 100;
      if (r < 15) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'SSR');
      } else if (r < 60) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'SR');
      } else {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'R');
      }
    } else if (slot.eggType === 'rare') {
      const r = Math.random() * 100;
      if (r < 40) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'R');
      } else if (r < 80) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'SR');
      } else {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'N');
      }
    } else {
      const r = Math.random() * 100;
      if (r < 70) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'N');
      } else if (r < 95) {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'R');
      } else {
        pool = PET_TEMPLATES.filter(x => x.rarity === 'SR');
      }
    }
    
    if (pool.length === 0) pool = PET_TEMPLATES;
    
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const petId = 'pet_' + Date.now();
    
    const newPet: OwnedPet = {
      id: petId,
      templateId: chosen.id,
      name: chosen.name,
      rarity: chosen.rarity,
      level: 1,
      xp: 0,
      hunger: 80,
      hygiene: 80,
      affection: 80,
      stamina: 100,
      health: 100,
      str: chosen.baseStr,
      agi: chosen.baseAgi,
      int: chosen.baseInt,
      vit: chosen.baseVit,
      luk: chosen.baseLuk,
      charm: 10,
      headwear: 'none',
      clothing: 'none',
      collar: 'none',
      effect: 'none',
      background: 'default'
    };
    
    setOwnedPets(prev => [...prev, newPet]);
    setIncubatorEggs(prev => prev.filter(x => x.id !== eggId));
    setHatchingResultPet(newPet);
    sound.playWin(true);
    addPetLog(`🎇 孵化：恭喜！一枚【${chosen.rarity}】级萌宠【${chosen.name}】在光芒中破壳而出！`);
  };

  const handleMinBet = () => {
    if (isPlaying) return;
    setBet(10);
    sound.playClick();
  };

  const handlePlusBet = () => {
    if (isPlaying) return;
    setBet(prev => Math.min(prev + 5, marbles));
    sound.playClick();
  };

  const handleMinusBet = () => {
    if (isPlaying) return;
    if (hasStarted) {
      if (bet <= lockedInitialBet) {
        sound.playLose();
        spawnFloatingText(200, 320, "已开始，不能低于初始投入！", "#ff4d80");
        return;
      }
      setBet(prev => Math.max(lockedInitialBet, prev - 5));
    } else {
      setBet(prev => Math.max(5, prev - 5));
    }
    sound.playClick();
  };

  // Canvas paint frame pipeline
  const render = (ctx: CanvasRenderingContext2D) => {
    ctx.save();

    if (screenShakeRef.current > 0) {
      const sx = (Math.random() - 0.5) * screenShakeRef.current;
      const sy = (Math.random() - 0.5) * screenShakeRef.current;
      ctx.translate(sx, sy);
      screenShakeRef.current *= 0.88;
      if (screenShakeRef.current < 0.2) screenShakeRef.current = 0;
    }

    // Warm retro cozy room sunny background
    ctx.fillStyle = '#faf3e8'; // soft warm cream white
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Render soft warm diagonal sunrays coming down from a virtual window
    ctx.beginPath();
    const rayGrad = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT * 0.8);
    rayGrad.addColorStop(0, 'rgba(255, 235, 185, 0.45)'); // bright gold
    rayGrad.addColorStop(0.5, 'rgba(255, 235, 185, 0.2)');
    rayGrad.addColorStop(1, 'rgba(255, 235, 185, 0.05)');
    ctx.fillStyle = rayGrad;
    // draw diagonal quadrilateral sunbeam
    ctx.moveTo(35, 0);
    ctx.lineTo(260, 0);
    ctx.lineTo(CANVAS_WIDTH + 80, CANVAS_HEIGHT * 0.95);
    ctx.lineTo(-40, CANVAS_HEIGHT * 0.8);
    ctx.closePath();
    ctx.fill();

    // Gentle vertical wood plank lines (wallpaper-style stripes)
    ctx.strokeStyle = 'rgba(138, 110, 85, 0.08)'; // cozy wood outline tone
    ctx.lineWidth = 1.2;
    for (let x = 0; x < CANVAS_WIDTH; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
      ctx.stroke();
    }

    // Draw cute cozy retro warm sparkles and hearts representing a warm sun-room aura
    const sparkles = [
      {x: 45, y: 70, char: '⭐', size: '10px', color: 'rgba(217, 119, 6, 0.22)'},
      {x: 305, y: 80, char: '☁️', size: '12px', color: 'rgba(255, 255, 255, 0.55)'}, 
      {x: 85, y: 155, char: '⭐', size: '8px', color: 'rgba(217, 119, 6, 0.18)'},
      {x: 275, y: 220, char: '☘️', size: '10px', color: 'rgba(123, 166, 93, 0.25)'}, 
      {x: 55, y: 320, char: '🌸', size: '9px', color: 'rgba(229, 115, 115, 0.28)'},
      {x: 315, y: 335, char: '⭐', size: '11px', color: 'rgba(217, 119, 6, 0.28)'}, 
      {x: 185, y: 280, char: '☁️', size: '11px', color: 'rgba(255, 255, 255, 0.45)'},
      {x: 125, y: 410, char: '🌸', size: '8px', color: 'rgba(229, 115, 115, 0.22)'}
    ];
    sparkles.forEach(sp => {
      ctx.fillStyle = sp.color;
      ctx.font = `${sp.size} sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(sp.char, sp.x, sp.y);
    });

    // Playfield boundaries split launcher lane separator wall (retro warm wooden trim column)
    ctx.strokeStyle = '#8a6e55'; // warm wood outline brown
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(PLAYFIELD_WIDTH, 90);
    ctx.lineTo(PLAYFIELD_WIDTH, CANVAS_HEIGHT);
    ctx.stroke();

    // Inner lighter inlay detail for wooden column
    ctx.strokeStyle = '#eddcc9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(PLAYFIELD_WIDTH, 90);
    ctx.lineTo(PLAYFIELD_WIDTH, CANVAS_HEIGHT);
    ctx.stroke();

    // Multiplier slots at the bottom (Cozy wooden bookshelf style channels)
    const slotWidth = PLAYFIELD_WIDTH / 12;
    for (let i = 0; i < 12; i++) {
      const leftX = i * slotWidth;
      const isLit = activeLitSlots.includes(i);

      if (isLit) {
        const slotGradient = ctx.createLinearGradient(leftX, 420, leftX + slotWidth, CANVAS_HEIGHT);
        // Soft cozy pastel glow colors corresponding to the image's sunbeams and plants
        let glowColor = '#e3b185'; // soft terracotta orange
        if (multiplierMode === 10) glowColor = '#da7757'; // warm rich terracotta
        if (multiplierMode === 8) glowColor = '#f5c35b'; // soft golden sunshine
        if (multiplierMode === 6) glowColor = '#94ba7e'; // cozy light leaf green

        slotGradient.addColorStop(0, `${glowColor}50`);
        slotGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = slotGradient;
        ctx.fillRect(leftX + 1, 440, slotWidth - 2, 100);

        // Highlight lit base border with wood/terracotta outline
        ctx.strokeStyle = glowColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(leftX + 1.5, 445, slotWidth - 3, 85);
      } else {
        ctx.fillStyle = 'rgba(237, 220, 201, 0.45)'; // soft warm wood shadow
        ctx.fillRect(leftX + 1, 440, slotWidth - 2, 100);
      }

      // Render channel descriptions multiplier (cozy readable bold monospace look)
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      if (isLit) {
        let textGlow = '#da7757'; 
        if (multiplierMode === 10) textGlow = '#bf4324'; 
        if (multiplierMode === 8) textGlow = '#b8811d'; 
        if (multiplierMode === 6) textGlow = '#54763c';
        ctx.fillStyle = textGlow;
        ctx.fillText(`${multiplierMode}x`, leftX + slotWidth / 2, 464);
      } else {
        ctx.fillStyle = '#a18c7c';
        ctx.fillText('0x', leftX + slotWidth / 2, 464);
      }

      // Slot simple layout numeric indexes
      ctx.font = '7.5px monospace';
      ctx.fillStyle = isLit ? '#bf4324' : '#8a6e55';
      ctx.fillText(`${i + 1}`, leftX + slotWidth / 2, 515);
    }

    // Dividers boards columns (warm dark wood outline)
    ctx.strokeStyle = '#8a6e55';
    ctx.lineWidth = 1.8;
    for (let i = 1; i <= 11; i++) {
      ctx.beginPath();
      ctx.moveTo(i * slotWidth, 440);
      ctx.lineTo(i * slotWidth, CANVAS_HEIGHT);
      ctx.stroke();
    }

    // Arc cover layout (warm chocolate wood outer guide arching over playfield)
    ctx.strokeStyle = '#8a6e55';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(172.5, 120, 172.5, Math.PI, 0, false);
    ctx.stroke();

    // Side screen border profiles and chocolate outer rim
    ctx.strokeStyle = '#54402e';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Render Row pegs on playfield (cozy warm wooden pins)
    pegsRef.current.forEach(peg => {
      const timeSinceHit = Date.now() - peg.lastHit;
      const isLitGlow = timeSinceHit < 150;

      if (isLitGlow) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.6)'; // bright sunny honey glow
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.radius + 6 * (1 - timeSinceHit / 150), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = '#ffcc66'; // Cozy butterscotch gold
      }

      ctx.beginPath();
      ctx.arc(peg.x, peg.y, peg.radius, 0, Math.PI * 2);
      ctx.shadowColor = isLitGlow ? '#ffea00' : '#8a6e55';
      ctx.shadowBlur = isLitGlow ? 12 : 1;
      ctx.fill();
      ctx.shadowBlur = 0; // reset shadow

      // Mini circle rim (wood outline)
      ctx.strokeStyle = isLitGlow ? '#ffffff' : '#54402e';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });

    // Slots divider caps (smooth terracotta/sage deflector wooden pins)
    dividerCapsRef.current.forEach(cap => {
      const timeSinceHit = Date.now() - cap.lastHit;
      const isLitGlow = timeSinceHit < 150;

      ctx.fillStyle = isLitGlow ? '#f5c35b' : '#b18265'; // golden yellow vs beautiful wood red-brown
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, cap.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#54402e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cap.x, cap.y, cap.radius, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Circular glowing Bumpers (styled as cozy pixel-art potted plants!)
    bumpersRef.current.forEach(bumper => {
      const timeSinceHit = Date.now() - bumper.lastHit;
      const hitRatio = Math.max(0, 1 - timeSinceHit / 200);

      ctx.save();
      // Light outer warm foliage glow
      const radialGlow = ctx.createRadialGradient(bumper.x, bumper.y, bumper.radius - 2, bumper.x, bumper.y, bumper.radius + 14 * hitRatio + 6);
      radialGlow.addColorStop(0, 'rgba(149, 184, 124, 0.45)'); // sage green shine
      radialGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = radialGlow;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius + 16, 0, Math.PI * 2);
      ctx.fill();

      // Teracotta pot base circle
      ctx.fillStyle = '#e3835e'; // cozy clay pot orange
      ctx.strokeStyle = '#54402e'; // dark wood brown outline
      ctx.lineWidth = 2.5 + 1.2 * hitRatio;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Draw cozy dark soil / inner pot line
      ctx.fillStyle = '#83654f';
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius - 3, 0, Math.PI * 2);
      ctx.fill();

      // Draw 5 cute little overlapping succulent leaves in the center (soft sage green)
      ctx.fillStyle = hitRatio > 0 ? '#b6dba2' : '#83ab71'; // leaf green
      ctx.strokeStyle = '#54402e';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) {
        const angle = (Math.PI / 2.5) * i;
        ctx.beginPath();
        const leafX = bumper.x + Math.cos(angle) * (bumper.radius * 0.48);
        const leafY = bumper.y + Math.sin(angle) * (bumper.radius * 0.48);
        ctx.arc(leafX, leafY, bumper.radius * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Cozy potted succulent center highlight bud
      ctx.fillStyle = '#ffbfaf'; // cute flower/core tint
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bumper label text descriptions (warm charcoal-brown text banner)
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      // Draw a mini badge
      ctx.fillStyle = 'rgba(255,255,255,0.76)';
      ctx.fillRect(bumper.x - 13, bumper.y - 5.5, 26, 11);
      ctx.strokeStyle = '#54402e';
      ctx.lineWidth = 1;
      ctx.strokeRect(bumper.x - 13, bumper.y - 5.5, 26, 11);
      
      ctx.fillStyle = '#54402e';
      ctx.fillText(bumper.label, bumper.x, bumper.y + 0.5);
      ctx.restore();
    });

    // Render spring launcher coils (copper/chocolate tone)
    const springX = 362.5;
    const springRestY = 540;
    const plungerTopY = 495 + plungerPull;

    ctx.strokeStyle = '#a68a72';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(springX - 6, springRestY);

    const coils = 11;
    const coilDistance = (springRestY - plungerTopY) / coils;
    for (let c = 1; c <= coils; c++) {
      const coilY = springRestY - c * coilDistance;
      const offset = c % 2 === 0 ? 6 : -6;
      ctx.lineTo(springX + offset, coilY);
    }
    ctx.stroke();

    // cylindrical plunger knob (baked terracotta/wooden button)
    ctx.fillStyle = '#da7757'; // warm clay terracotta color
    ctx.beginPath();
    ctx.roundRect(springX - 9, plungerTopY - 3, 18, 7, 2);
    ctx.fill();
    ctx.strokeStyle = '#54402e';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Active ball (cute coral warm sunstone marble)
    const b = physicsBallRef.current;
    if (b && b.active) {
      ctx.save();
      
      // Radiant sunstone marble glow
      const ballGlow = ctx.createRadialGradient(b.x, b.y, 1, b.x, b.y, BALL_RADIUS + 6);
      ballGlow.addColorStop(0, '#ffffff');
      ballGlow.addColorStop(0.3, 'rgba(230, 81, 0, 0.45)'); // warm cozy gold-orange shadow glow
      ballGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = ballGlow;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_RADIUS + 6, 0, Math.PI * 2);
      ctx.fill();

      // Sunstone aesthetic peach sphere (warm peachy terracotta)
      const sphereRender = ctx.createRadialGradient(b.x - 2, b.y - 2, 1, b.x, b.y, BALL_RADIUS);
      sphereRender.addColorStop(0, '#fffbf0');
      sphereRender.addColorStop(0.4, '#f0a38d'); // sweet apricot
      sphereRender.addColorStop(1, '#a6442e'); // warm terracotta core
      ctx.fillStyle = sphereRender;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      // Outlines
      ctx.strokeStyle = '#54402e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      // Glossy dot
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x - 1.8, b.y - 1.8, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Resting staging idle ball (matching cute cozy coral pearl)
      ctx.save();
      const idleY = 485;
      const sphereRender = ctx.createRadialGradient(INITIAL_BALL_X - 1.5, idleY - 1.5, 1, INITIAL_BALL_X, idleY, BALL_RADIUS);
      sphereRender.addColorStop(0, '#fffbf0');
      sphereRender.addColorStop(0.5, '#f0a38d');
      sphereRender.addColorStop(1, '#a6442e');
      ctx.fillStyle = sphereRender;
      ctx.beginPath();
      ctx.arc(INITIAL_BALL_X, idleY, BALL_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#54402e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(INITIAL_BALL_X, idleY, BALL_RADIUS, 0, Math.PI * 2);
      ctx.stroke();

      // glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(INITIAL_BALL_X - 1.2, idleY - 1.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Trail particle draws
    particlesRef.current.forEach((p, idx) => {
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        particlesRef.current.splice(idx, 1);
        return;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      if (p.isStar) {
        ctx.beginPath();
        const rOuter = p.size * 2.2;
        const rInner = p.size * 0.9;
        for (let i = 0; i < 5; i++) {
          const angle = (Math.PI / 2.5) * i - Math.PI / 2;
          ctx.lineTo(p.x + Math.cos(angle) * rOuter, p.y + Math.sin(angle) * rOuter);
          const nextAngle = angle + Math.PI / 5;
          ctx.lineTo(p.x + Math.cos(nextAngle) * rInner, p.y + Math.sin(nextAngle) * rInner);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // Floating micro-messages text labels draws
    floatingTextsRef.current.forEach((ft, idx) => {
      ft.y += ft.speedY;
      ft.alpha -= 0.016;

      if (ft.alpha <= 0) {
        floatingTextsRef.current.splice(idx, 1);
        return;
      }

      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);

      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });

    ctx.restore();
  };

  return (
    <div className="min-h-screen bg-pink-100 arcade-grid-bg flex flex-col justify-start items-center select-none antialiased relative overflow-x-hidden pt-6 pb-12 font-sans">
      
      {/* Cozy Vintage Fluffy Rug decorative backdrop */}
      <div className="absolute top-[48%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[725px] h-[725px] rounded-full bg-[#fdfbf7] border-[4px] border-dashed border-[#ecdccb] z-0 pointer-events-none opacity-85 shadow-sm">
        <div className="absolute inset-8 rounded-full border border-dashed border-[#f4e6d4]"></div>
      </div>

      {/* Kawaii Retro Arcade Cabinet Frame */}
      <main className="relative z-10 w-full max-w-[440px] bg-gradient-to-b from-[#fbf8f5] to-[#f4ebe1] flex flex-col overflow-hidden rounded-[36px] border-[12px] border-[#54402e] shadow-2xl pixel-shadow">
        
        {/* Retro Header Marquee Ribbon */}
        <div className="w-full bg-[#54402e] text-white py-3.5 px-4 flex justify-between items-center relative overflow-hidden border-b-[6px] border-[#8a6e55]">
          {/* Decorative blinking neon circles */}
          <div className="flex gap-1.5 z-10">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffa07a] animate-pulse"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffcc66] animate-pulse" style={{ animationDelay: '0.2s' }}></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#99c28c] animate-pulse" style={{ animationDelay: '0.4s' }}></span>
          </div>

          <div className="flex flex-col items-center select-none text-center z-10">
            {/* Extremely cute bubbly display title representing an arcade logo */}
            <span className="text-[17px] font-black tracking-wider text-[#ffcc66] uppercase font-display-lg drop-shadow-[0_2.5px_0px_#bf4324] animate-wave-bounce flex items-center gap-1">
              🏡 COZY PLAY PARLOR 🌸
            </span>
            <span className="text-[8px] font-bold text-[#eedcc9] tracking-widest font-mono uppercase">
              warm physical gaming station
            </span>
          </div>

          <div className="flex gap-1.5 z-10">
            <span className="w-2.5 h-2.5 rounded-full bg-[#99c28c] animate-pulse" style={{ animationDelay: '0.4s' }}></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffcc66] animate-pulse" style={{ animationDelay: '0.2s' }}></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffa07a] animate-pulse"></span>
          </div>
          
          {/* Subtle diagonal glossy lines */}
          <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none translate-x-[-50%] animate-pulse"></div>
        </div>

        {/* Console upper frame window for SCORE, CARDS, & BALLS pods */}
        <header className="px-3 pt-3.5 pb-2.5 flex justify-between items-center bg-gradient-to-r from-[#faf6f0] to-[#fffbfd] border-b-2 border-[#54402e] gap-2">
          
          {/* SCORE Pod */}
          <div className="flex flex-col flex-1 max-w-[125px] items-center" id="score_pod">
            <span className="text-[9px] font-black text-[#bf4324] mb-1 uppercase tracking-wider block text-center">🏆 得分 SCORE</span>
            <div className="bg-[#faf6f0] rounded-xl py-1.5 px-2 border-2 border-[#8a6e55] shadow-inner text-center w-full">
              <span className="text-xs font-bold text-[#bf4324] font-mono tracking-wider block leading-none">
                {String(sessionScore).padStart(6, '0')}
              </span>
            </div>
          </div>

          {/* CARDS Pod with bouncing cute kitty mascot */}
          <div className="flex flex-col flex-1 max-w-[125px] items-center relative" id="cards_pod">
            <span className="text-[9px] font-black text-[#3c765c] mb-1 uppercase tracking-wider block text-center flex items-center justify-center gap-0.5">
              <span className="animate-bounce inline-block">🐱</span> 🎟️ 点卡 CARDS
            </span>
            <div className="bg-[#faf6f0] rounded-xl py-1.5 px-2 border-2 border-[#94ba7e] shadow-inner text-center w-full relative overflow-hidden">
              <span className="text-xs font-bold text-[#3c765c] font-mono tracking-wider block leading-none">
                {String(scoreCards).padStart(4, '0')}
              </span>
              <span className="absolute -top-1 -right-1 flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#94ba7e] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#94ba7e]"></span>
              </span>
            </div>
          </div>

          {/* BALLS Remaining capacity Pod */}
          <div className="flex flex-col flex-1 max-w-[125px] items-center" id="balls_pod">
            <span className="text-[9px] font-black text-[#9e5c43] mb-1 uppercase tracking-wider block text-center">🔮 余球 BALLS</span>
            <div className="bg-[#faf6f0] rounded-xl py-1.5 px-2 border-2 border-[#da7757] shadow-inner text-center w-full">
              <span className="text-xs font-bold text-[#9e5c43] font-mono tracking-wider block leading-none">
                {String(marbles).padStart(4, '0')}
              </span>
            </div>
          </div>

        </header>

        {/* Interactive Machine Game Mode Tabs */}
        <div className="bg-[#eddcc9] px-2 py-2 grid grid-cols-4 gap-1.5 border-b-[3px] border-[#54402e]">
          <button
            onClick={() => { setActiveTab('pinball'); sound.playClick(); }}
            className={`py-1.5 px-1 text-[10px] font-black rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 border-2 ${
              activeTab === 'pinball'
                ? 'bg-[#da7757] border-[#54402e] text-white shadow-[0_2.5px_0px_#54402e] scale-[1.03]'
                : 'bg-[#faf6f2] border-[#d5c5b5] text-[#8a6e55] hover:text-[#54402e]'
            }`}
          >
            <span>🍵</span><span>茶室弹珠</span>
          </button>
          <button
            onClick={() => { setActiveTab('pet'); sound.playClick(); if (!isRenaming) setTempPetName(petName); }}
            className={`py-1.5 px-1 text-[10px] font-black rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 border-2 ${
              activeTab === 'pet'
                ? 'bg-[#f5c35b] border-[#54402e] text-[#54402e] shadow-[0_2.5px_0px_#54402e] scale-[1.03]'
                : 'bg-[#faf6f2] border-[#d5c5b5] text-[#8a6e55] hover:text-[#54402e]'
            }`}
          >
            <span>🐾</span><span>田园猫咪</span>
          </button>
          <button
            onClick={() => { setActiveTab('gacha'); sound.playClick(); }}
            className={`py-1.5 px-1 text-[10px] font-black rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 border-2 ${
              activeTab === 'gacha'
                ? 'bg-[#94ba7e] border-[#54402e] text-[#54402e] shadow-[0_2.5px_0px_#54402e] scale-[1.03]'
                : 'bg-[#faf6f2] border-[#d5c5b5] text-[#8a6e55] hover:text-[#54402e]'
            }`}
          >
            <span>🥚</span><span>温室扭蛋</span>
          </button>
          <button
            onClick={() => { setActiveTab('wardrobe'); sound.playClick(); }}
            className={`py-1.5 px-1 text-[10px] font-black rounded-xl transition-all flex flex-col items-center justify-center gap-0.5 border-2 ${
              activeTab === 'wardrobe'
                ? 'bg-[#e3b185] border-[#54402e] text-[#54402e] shadow-[0_2.5px_0px_#54402e] scale-[1.03]'
                : 'bg-[#faf6f2] border-[#d5c5b5] text-[#8a6e55] hover:text-[#54402e]'
            }`}
          >
            <span>👗</span><span>随身衣橱</span>
          </button>
        </div>

        {/* Cabinet Inner Screen / Visual representation area wrapping canvas */}
        <div className="bg-[#f0e6da] p-3 border-b-8 border-[#54402e] relative animate-fade-in" id="cabinet_screen">
          
          {/* Vintage Side screen sticker ornaments */}
          <div className="absolute top-1 left-2.5 text-[9px] text-[#8a6e55] font-black z-10 pointer-events-none uppercase tracking-tighter sm:block hidden opacity-60">◀ COZY-PARLOR-12A</div>
          <div className="absolute top-1 right-2.5 text-[9px] text-[#8a6e55] font-black z-10 pointer-events-none uppercase tracking-tighter sm:block hidden opacity-60">SOOTHE SUNSHINE ▶</div>

          {/* PINBALL PLAYFIELD SCREEN */}
          <div 
            style={{ display: activeTab === 'pinball' ? 'block' : 'none' }}
            className="relative mx-auto rounded-3xl overflow-hidden border-[6px] border-[#54402e] p-1 bg-[#faf3e8] shadow-2xl max-w-fit"
          >
            <canvas 
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              className="block rounded-2xl"
            />
            
            {/* Retro CRT Scanlines filter cover overlay */}
            <div className="absolute inset-1 pointer-events-none scanlines rounded-2xl opacity-60"></div>

            {/* Quick help trigger floating buttons inside the arcade screen */}
            <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 z-20">
              <button 
                onClick={() => setSoundEnabled(prev => !prev)}
                className="p-1 px-1.5 rounded-lg bg-[#faf6f0]/85 backdrop-blur-sm border-2 border-[#8a6e55] hover:bg-[#eddcc9] text-[#54402e] shadow-sm transition-all active:scale-90"
                title={soundEnabled ? "静音" : "开启音效"}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#da7757]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-gray-400" />
                )}
              </button>
              <button 
                onClick={() => setShowHelp(true)}
                className="p-1 px-1.5 rounded-lg bg-[#faf6f0]/85 backdrop-blur-sm border-2 border-[#8a6e55] hover:bg-[#eddcc9] text-[#54402e] shadow-sm transition-all active:scale-90 flex items-center justify-center"
                title="帮助"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#3c765c]" />
              </button>
            </div>

            {/* Hold space dynamic pointer warning if not in action */}
            {!isPlaying && (
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 bg-[#fdfbe9] px-3.5 py-1.5 rounded-xl border-2 border-[#8a6e55] text-[9.5px] text-[#bf4324] text-center shadow-md pointer-events-none tracking-tight font-black animate-wave-bounce">
                {!hasStarted ? "🎯 投入至少 5 颗弹珠后，点击[开始游戏]！" : "🚀 向下拉拽右侧[拉杆]发射弹珠！"}
              </div>
            )}
          </div>
                {/* VIRTUAL PET STATION SCREEN */}
          <div 
            style={{ display: activeTab === 'pet' ? 'flex' : 'none', width: `${CANVAS_WIDTH}px`, height: `${CANVAS_HEIGHT}px` }}
            className="relative mx-auto rounded-3xl overflow-hidden border-[6px] border-[#54402e] bg-[#faf3e8] p-3 shadow-2xl flex-col justify-between text-[#54402e]"
          >
            {/* Retro scanlines wrapper */}
            <div className="absolute inset-0 pointer-events-none scanlines z-20 rounded-2xl opacity-45"></div>

            {/* Summon Summoning Rail Selector */}
            <div className="z-10 flex gap-2 items-center overflow-x-auto pb-1.5 border-b border-[#d5c3b3] mb-1 scrollbar-thin">
              {ownedPets.map(p => {
                const isSelected = p.id === activePetId;
                const temp = PET_TEMPLATES.find(x => x.id === p.templateId);
                return (
                  <button
                    key={p.id}
                    onClick={() => handleSwitchActivePet(p.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border-2 whitespace-nowrap text-[8.5px] font-bold transition-all ${
                      isSelected
                        ? 'bg-[#f5c35b] border-[#54402e] text-[#54402e] scale-102 shadow-[0_2px_0px_#54402e]'
                        : 'bg-[#fcf8f2] border-[#d5c3b3] text-[#8a6e55]'
                    }`}
                  >
                    <span>{temp?.emoji}</span>
                    <span>{p.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Inner Module Sub Tabs */}
            <div className="z-10 grid grid-cols-3 gap-1 bg-[#eddcc9] p-1 rounded-xl border-2 border-[#54402e] mb-1">
              {(['care', 'attributes', 'combat'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => { setPetInnerTab(tab); sound.playClick(); }}
                  className={`py-1 text-[9px] font-black rounded-lg transition-all ${
                    petInnerTab === tab
                      ? 'bg-[#da7757] text-[#ffebeb] border border-[#54402e] shadow-sm'
                      : 'text-[#8a6e55] hover:text-[#54402e]'
                  }`}
                >
                  {tab === 'care' && '🏠 互动房间'}
                  {tab === 'attributes' && '💪 战斗属性'}
                  {tab === 'combat' && '⚔️ 热血对决'}
                </button>
              ))}
            </div>

            {/* Inner Tab Care Room view */}
            {petInnerTab === 'care' && (
              <>
                {/* Status Bar */}
                <div className="z-10 bg-[#fdfaf5] border-2 border-[#8a6e55] rounded-xl p-1.5 flex flex-col gap-1 shadow-inner text-[#54402e]">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-1 text-[10px]">
                      {isRenaming ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={tempPetName}
                            maxLength={6}
                            onChange={(e) => setTempPetName(e.target.value)}
                            className="bg-[#faf6f0] border-2 border-[#8a6e55] text-[9px] px-1 py-0.5 rounded text-[#54402e] focus:outline-none w-16 font-bold"
                          />
                          <button
                            onClick={() => {
                              const cleaned = tempPetName.trim();
                              if (cleaned) {
                                setPetName(cleaned);
                                addPetLog(`📝 已将宠物的名字修改为 "${cleaned}"`);
                              }
                              setIsRenaming(false);
                              sound.playClick();
                            }}
                            className="px-1 text-[8px] bg-emerald-600 text-white rounded-lg font-bold"
                          >
                            ✔
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <span className="font-extrabold text-[#bf4324]">{petName}</span>
                          <button onClick={() => { setTempPetName(petName); setIsRenaming(true); sound.playClick(); }} className="text-[8px] text-gray-500 hover:text-red-500">✏️</button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 bg-[#f5b041]/15 border border-[#f5b041]/45 px-1.5 rounded-full text-[8.5px] text-[#b8811d] font-black tracking-wider">
                      LV.<strong>{petLevel}</strong>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[7px] text-[#8a6e55] font-mono leading-none">
                      <span>EXP</span>
                      <span>{petXP} / {petLevel * 20}</span>
                    </div>
                    <div className="w-full bg-[#fcf8f2] rounded-full h-1 mt-0.5 overflow-hidden border border-[#d5c5b5]">
                      <div className="bg-gradient-to-r from-[#e3b185] to-[#da7757] h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, (petXP / (petLevel * 20)) * 100)}%` }} />
                    </div>
                  </div>
                </div>

                {/* Central Playroom back-dropped custom background mapping */}
                <div className={`z-10 flex-1 my-1.5 rounded-2xl border-2 relative flex flex-col justify-center items-center overflow-hidden bg-gradient-to-b ${
                  activePet.background === 'cyber_room' ? 'from-[#ebf4f6] to-[#b9dbe3] border-[#547980] shadow-inner' :
                  activePet.background === 'arcade' ? 'from-[#fdf1e2] to-[#eddcc9] border-[#8a6e55]' :
                  activePet.background === 'beach' ? 'from-[#fff3e0] via-[#ffe0b2] to-[#f4a261] border-[#e76f51]' :
                  'from-[#faf5ef] to-[#f5ebd7] border-[#8a6e55]'
                }`}>
                  
                  {/* Speech Bubble */}
                  <div className="absolute top-2 bg-[#fdfcf7] border-2 border-[#8a6e55] rounded-xl px-2.5 py-1 text-[8.5px] text-[#54402e] font-bold max-w-[210px] text-center shadow-sm animate-wave-bounce cozy-dialogue-shadow">
                    <span className="relative z-10 block leading-tight">
                      {petMood === 'eating' && "哈呜哈呜！高级罐头味道一级棒！😋"}
                      {petMood === 'bathing' && "沐浴香皂起泡泡，身上香水好好闻~ 🛁"}
                      {petMood === 'playing' && "哇哈！抓毛线球真带劲！🧶✨"}
                      {petMood === 'idle' && (
                        <>
                          {petHunger < 35 && `肚子咕噜咕噜，给口罐头 🥫 嘛`}
                          {petHunger >= 35 && petHygiene < 35 && `身上脏兮兮，需要洗香香 🧼 ~`}
                          {petHunger >= 35 && petHygiene >= 35 && petAffection < 35 && `无聊，陪我玩耍毛线球 🧶 ~`}
                          {petHunger >= 40 && petHygiene >= 40 && petAffection >= 40 && `今天穿上服装感觉自己闪亮亮 👑 ！`}
                        </>
                      )}
                    </span>
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-[#fdfcf7] border-r border-[#8a6e55] border-b border-[#8a6e55] rotate-45"></div>
                  </div>

                  {/* Equipped physical rendering overlay inside scene */}
                  <div className="scale-85 mt-2 flex flex-col items-center">
                    {renderPetWithOutfits(activePet)}
                    <span className="text-[7.5px] font-mono text-[#8a6e55] mt-2 font-bold">
                      精力 (🔋): <strong>{activePet.stamina ?? 100}</strong> | 健康 (🩺): <strong>{activePet.health ?? 100}</strong>
                    </span>
                  </div>
                </div>

                {/* Interaction level bars */}
                <div className="z-10 grid grid-cols-3 gap-1 bg-[#eddcc9] border-2 border-[#54402e] rounded-xl p-1.5 shadow-inner">
                  <div className="text-center">
                    <span className="text-[7.5px] text-[#da7757] font-black tracking-wider block">🍗 饱食</span>
                    <div className="bg-[#faf6f0] border border-[#a18c7c] rounded-full h-2 mt-0.5 relative overflow-hidden flex items-center justify-center">
                      <div className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-[#da7757] to-[#e3b185] rounded-full" style={{ width: `${petHunger}%` }} />
                      <span className="relative z-10 text-[7px] font-mono font-black text-[#54402e]">{petHunger}%</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <span className="text-[7.5px] text-[#54763c] font-black tracking-wider block">🧼 洁净</span>
                    <div className="bg-[#faf6f0] border border-[#a18c7c] rounded-full h-2 mt-0.5 relative overflow-hidden flex items-center justify-center">
                      <div className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-[#7ba65d] to-[#9cd69c] rounded-full" style={{ width: `${petHygiene}%` }} />
                      <span className="relative z-10 text-[7px] font-mono font-black text-[#54402e]">{petHygiene}%</span>
                    </div>
                  </div>
                  <div className="text-center">
                    <span className="text-[7.5px] text-[#b8811d] font-black tracking-wider block">❤️ 亲密</span>
                    <div className="bg-[#faf6f0] border border-[#a18c7c] rounded-full h-2 mt-0.5 relative overflow-hidden flex items-center justify-center">
                      <div className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-[#f5b041] to-[#ffda7a] rounded-full" style={{ width: `${petAffection}%` }} />
                      <span className="relative z-10 text-[7px] font-mono font-black text-[#54402e]">{petAffection}%</span>
                    </div>
                  </div>
                </div>

                {/* Action panel targeting backpack stocks */}
                <div className="z-10 grid grid-cols-6 gap-1 my-1.5 text-center">
                  <button onClick={handleFeedPet} className="py-1 rounded-xl bg-[#faf6f2] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">🥫</span>
                    <span className="text-[7.5px]">罐头 ({backpackItems.can ?? 0})</span>
                  </button>
                  <button onClick={handleWashPet} className="py-1 rounded-xl bg-[#faf6f2] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">🧼</span>
                    <span className="text-[7.5px]">香皂 ({backpackItems.soap ?? 0})</span>
                  </button>
                  <button onClick={handlePlayWithPet} className="py-1 rounded-xl bg-[#faf6f2] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">🧶</span>
                    <span className="text-[7.5px]">玩具 ({backpackItems.toy ?? 0})</span>
                  </button>
                  <button onClick={handleUseEnergyElixir} className="py-1 rounded-xl bg-[#faf6f2] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">🧪</span>
                    <span className="text-[7.5px]">精力 ({backpackItems.energy ?? 0})</span>
                  </button>
                  <button onClick={handleUseMedicine} className="py-1 rounded-xl bg-[#faf6f2] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">💊</span>
                    <span className="text-[7.5px]">解药 ({backpackItems.medicine ?? 0})</span>
                  </button>
                  <button onClick={handleSleepPet} className="py-1 rounded-xl bg-[#eadecf] hover:bg-[#eddcc9] border-2 border-[#8a6e55] flex flex-col items-center justify-center text-[#54402e] font-black transition-all active:scale-95">
                    <span className="text-xs">💤</span>
                    <span className="text-[7.5px] text-[#8a6e55]">睡觉</span>
                  </button>
                </div>
              </>
            )}

            {/* Inner Tab Attributes workout view */}
            {petInnerTab === 'attributes' && (
              <div className="z-10 flex-grow flex flex-col justify-between overflow-y-auto pr-1">
                <div className="bg-[#fcf8f2] rounded-xl border-2 border-[#8a6e55] p-2 flex items-center justify-between shadow-inner mb-2 text-[#54402e]">
                  <div className="flex flex-col">
                    <span className="text-[9px] text-[#b8811d] uppercase tracking-wider font-bold">⚔️ 综合戰力 (Power)</span>
                    <span className="text-lg font-mono font-black text-[#bf4324] block">{getPetCombatPower(activePet)} PTS</span>
                  </div>
                  <div className="text-[9px] text-right font-semibold text-[#8a6e55]">
                    <div>体力 (🔋): {activePet.stamina}/100</div>
                    <div>健康 (🩺): {activePet.health}/100</div>
                  </div>
                </div>

                {/* Attributes progress segments */}
                <div className="space-y-1.5 bg-[#faf6f0] p-2 rounded-xl border-2 border-[#8a6e55] text-[9px] text-[#54402e]">
                  {[
                    { label: '🏋️ 力量 (Strength)', value: activePet.str, color: 'from-[#da7757] to-[#e3b185]', t: 'str' as const },
                    { label: '🏃 敏捷 (Agility)', value: activePet.agi, color: 'from-[#f5b041] to-[#ffda7a]', t: 'agi' as const },
                    { label: '🎓 智力 (Intellect)', value: activePet.int, color: 'from-[#7ba65d] to-[#9cd69c]', t: 'int' as const },
                    { label: '🧱 耐久 (Vitality)', value: activePet.vit, color: 'from-[#b18265] to-[#eddcc9]', t: 'vit' as const },
                    { label: '🍀 幸运 (Luck)', value: activePet.luk, color: 'from-[#fcd34d] to-[#fef08a]', t: 'luk' as const },
                    { label: '💅 魅力 (Charm)', value: activePet.charm, color: 'from-[#ffa07a] to-[#ffda7a]', t: 'none' }
                  ].map(attr => (
                    <div key={attr.label} className="grid grid-cols-12 items-center gap-1.5">
                      <span className="col-span-4 font-bold text-[#54402e] select-none text-[8px] leading-tight">{attr.label}</span>
                      <div className="col-span-6 bg-[#fcf8f2] rounded-full h-2.5 overflow-hidden border border-[#d5c5b5] flex items-center justify-end relative">
                        <div className={`absolute left-0 top-0 bottom-0 bg-gradient-to-r ${attr.color}`} style={{ width: `${Math.min(100, (attr.value / 120) * 100)}%` }} />
                        <span className="relative z-10 text-[7px] font-mono font-bold pr-1 select-none text-[#54402e]">{attr.value}</span>
                      </div>
                      <div className="col-span-2">
                        {attr.t !== 'none' && (
                          <button
                            onClick={() => handleTrainingAction(attr.t as any)}
                            className="w-full text-center py-0.5 bg-[#e3b185] hover:bg-[#da7757] text-[#54402e] active:scale-95 border border-[#8a6e55] select-none text-[7.5px] rounded-lg font-black transition-all shadow-sm"
                            title="花费1点卡，消耗15点精力训练，属性加2，经验加15"
                          >
                            训练
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-[7.5px] text-[#8a6e55] italic text-center mt-2 select-none leading-normal">
                  💡 提示：精力过低无法进行属性深造磨炼，让宝贝在首页点击 [睡觉💤] 挂机或喂食储蓄精力。
                </p>
              </div>
            )}

            {/* Inner Tab Retro combat view */}
            {petInnerTab === 'combat' && (
              <div className="z-10 flex-grow flex flex-col justify-between overflow-y-auto">
                {!combatActive ? (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-[#da7757] font-black block tracking-wider uppercase mb-1">🥊 茶馆乡野虚拟竞技场</span>
                    
                    <div className="grid grid-cols-1 gap-1.5 max-h-[195px] overflow-y-auto scrollbar-thin pr-1">
                      {OPPONENTS.map(opp => (
                        <div key={opp.id} className="bg-[#faf6f0] border-2 border-[#8a6e55] rounded-xl p-1.5 flex items-center justify-between hover:bg-[#f6efe4] text-[#54402e]">
                          <div className="flex items-center gap-2">
                            <span className="text-2xl">{opp.emoji}</span>
                            <div className="leading-normal">
                              <p className="text-[9px] font-black text-[#bf4324]">{opp.name}</p>
                              <p className="text-[7.5px] text-[#8a6e55] font-semibold font-mono">Lv.{opp.level} | 力量:{opp.baseStr} 回避:{opp.baseAgi}</p>
                            </div>
                          </div>
                          
                          <button
                            onClick={() => handleStartAutoBattle(opp.id)}
                            className="px-3 py-1 bg-[#da7757] hover:bg-[#bf4324] text-white border border-[#54402e] select-none text-[8.5px] rounded-xl font-bold transition-all active:scale-95 shadow"
                          >
                            对决 ⚔️
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  /* Live combat match visual box log */
                  <div className="bg-[#3e2d1f] p-2 rounded-xl text-left border-2 border-[#54402e] flex flex-col h-full justify-between font-mono text-white shadow-inner">
                    <div className="flex justify-between items-center pb-1 border-b border-[#8a6e55]/40 text-[8px] text-[#f5c35b]">
                      <span>🥊 战地现场 🥊</span>
                      <span className="animate-pulse">● LIVE STREAMING</span>
                    </div>

                    {/* Health meter boxes */}
                    <div className="grid grid-cols-2 gap-2 my-1 text-[8px] font-bold">
                      <div className="bg-[#2a1d13] p-1.5 rounded border border-[#8a6e55]">
                        <p className="text-teal-300 truncate">{petName} (己方)</p>
                        <div className="bg-[#120e1d] h-1.5 rounded-full overflow-hidden mt-0.5 relative border border-[#54402e]">
                          <div className="bg-gradient-to-r from-teal-400 to-[#7ba65d] h-full transition-all" style={{ width: `${Math.min(100, (combatHpPlayer / combatHpMaxPlayer) * 100)}%` }} />
                        </div>
                        <p className="text-[7.5px] font-mono text-gray-300 mt-0.5">{combatHpPlayer} / {combatHpMaxPlayer} HP</p>
                      </div>

                      <div className="bg-[#2a1d13] p-1.5 rounded border border-[#8a6e55]">
                        <p className="text-[#da7757] truncate">{combatOpponent?.name ?? '挑战怪'}</p>
                        <div className="bg-[#120e1d] h-1.5 rounded-full overflow-hidden mt-0.5 relative border border-[#54402e]">
                          <div className="bg-gradient-to-r from-[#da7757] to-red-400 h-full transition-all" style={{ width: `${Math.min(100, ( (combatOpponent?.hpCurrent ?? 0) / (combatOpponent?.hpMax ?? 1) ) * 100)}%` }} />
                        </div>
                        <p className="text-[7.5px] font-mono text-gray-300 mt-0.5">{combatOpponent?.hpCurrent ?? 0} / {combatOpponent?.hpMax ?? 100} HP</p>
                      </div>
                    </div>

                    <div className="bg-[#24170d] p-1.5 rounded overflow-y-auto h-[105px] font-mono text-[7px] text-[#faead1] space-y-1 scrollbar-thin">
                      {combatLogs.map((log, idx) => (
                        <p key={idx} className="border-b border-white/5 pb-0.5 leading-normal">{log}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Bottom dialogue strip logs for Pet interactions */}
            <div className="z-10 bg-[#fdfbf6] border-2 border-[#8a6e55] rounded-xl p-1 h-8 overflow-y-auto text-[7.5px] font-mono text-[#8a6e55] leading-normal flex flex-col shadow-inner select-none">
              {petLogs.length === 0 ? (
                <span className="text-gray-400 text-center italic">暂无行动日志...</span>
              ) : (
                petLogs.map((log, index) => (
                  <div key={index} className="pb-0.5">
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* GACHA INCUBATION ROOM TAB SCREEN */}
          <div 
            style={{ display: activeTab === 'gacha' ? 'flex' : 'none', width: `${CANVAS_WIDTH}px`, height: `${CANVAS_HEIGHT}px` }}
            className="relative mx-auto rounded-3xl overflow-hidden border-[6px] border-[#54402e] bg-[#faf3e8] p-3 shadow-2xl flex flex-col justify-between text-[#54402e]"
          >
            <div className="absolute inset-0 pointer-events-none scanlines z-20 rounded-2xl opacity-40"></div>

            <div className="z-10">
              <span className="text-[9.5px] font-black text-[#da7757] tracking-widest block uppercase text-center mb-1">🌸 植物温室大棚孵化园</span>
              
              {/* Active Incubators container panel */}
              <div className="grid grid-cols-3 gap-2 bg-[#eddcc9] p-2 rounded-2xl border border-[#8a6e55] shadow-inner">
                {[0, 1, 2].map(idx => {
                  const item = incubatorEggs[idx];
                  return (
                    <div key={idx} className="bg-[#faf6f0] border-2 border-dashed border-[#8a6e55] rounded-xl py-2 px-1 flex flex-col items-center justify-center min-h-[110px] relative">
                      {item ? (
                        <div className="text-center flex flex-col items-center w-full justify-between h-full">
                          <span className="text-3xl animate-bounce-slow">
                            {item.eggType === 'neon' ? '🪺' : '🥚'}
                          </span>
                          
                          <p className="text-[8px] font-black text-[#54402e] mt-1">
                            {item.eggType === 'neon' ? '霓虹蛋' : item.eggType === 'rare' ? '炫彩蛋' : '普通蛋'}
                          </p>

                          {item.status === 'hatching' ? (
                            <div className="w-full mt-1">
                              <div className="bg-[#faf6f0] border border-[#8a6e55] px-1.5 py-0.5 rounded-lg text-[8px] font-mono text-[#bf4324] font-black">
                                {item.timeLeft}s
                              </div>
                              <div className="w-full bg-[#eadecf] rounded-full h-1 mt-1 overflow-hidden border border-[#d5c5b5]">
                                <div 
                                  className="bg-gradient-to-r from-[#e3b185] to-[#da7757] h-full" 
                                  style={{ width: `${((item.totalTime - item.timeLeft) / item.totalTime) * 100}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleClaimHatchedEgg(item.id)}
                              className="mt-1 w-full py-0.5 bg-[#da7757] hover:bg-[#bf4324] text-white text-[8px] font-black rounded-lg border border-[#54402e] shadow-sm"
                            >
                              破壳 💥
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[#8a6e55] font-mono text-center">
                          <span className="text-2xl block select-none opacity-45">💤</span>
                          <span className="text-[6.5px] tracking-tight text-[#8a6e55]/80 block uppercase font-bold mt-1">空闲插槽</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Egg Shop Selector triggers */}
            <div className="z-10 my-2 space-y-1.5">
              <span className="text-[8.5px] font-black text-[#da7757] tracking-wider block uppercase">🛒 茶寮集市购买萌宠萌蛋</span>
              
              <div className="grid grid-cols-3 gap-1.5 font-sans">
                {[
                  { type: 'common' as const, name: '普通蛋', emoji: '🥚', price: 5, time: '15秒', color: 'border-[#8a6e55] bg-[#faf6f2] text-[#54402e] hover:bg-[#eadecf]' },
                  { type: 'rare' as const, name: '炫彩蛋', emoji: '🥚', price: 8, time: '30秒', color: 'border-[#da7757] bg-[#fdf5ee] text-[#54402e] hover:bg-[#fdefdf]' },
                  { type: 'neon' as const, name: '星霓虹蛋', emoji: '🪺', price: 12, time: '45秒', color: 'border-[#f5c35b] bg-[#fefaf0] text-[#54402e] hover:bg-[#fdf1d6]' }
                ].map(egg => (
                  <button
                    key={egg.type}
                    disabled={incubatorEggs.length >= 3}
                    onClick={() => handleBuyEgg(egg.type)}
                    className={`border-2 rounded-2xl p-1.5 flex flex-col items-center justify-between text-center transition-all active:scale-95 disabled:opacity-40 select-none ${egg.color}`}
                  >
                    <span className="text-2xl">{egg.emoji}</span>
                    <p className="text-[9px] font-bold mt-1 leading-tight">{egg.name}</p>
                    <p className="text-[7.5px] text-[#8a6e55] font-medium font-mono">⏰ {egg.time}</p>
                    
                    <div className="text-[8.5px] font-black text-[#bf4324] mt-1 font-mono leading-none bg-[#faf6f0] px-1.5 py-0.5 rounded-lg border border-[#8a6e55]">
                      🎟️x{egg.price}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Probability breakdown banner */}
            <div className="z-10 bg-[#faf6f0] border border-[#8a6e55] p-2 rounded-xl text-[7px] text-[#8a6e55] font-mono leading-normal shadow-sm mb-1">
              <span className="font-extrabold uppercase block text-[#bf4324] mb-0.5">🐾 生物基因出货概率公示:</span>
              <p>🍀 【普通蛋】 N: 70% | R: 25% | SR: 5% | SSR: 0%</p>
              <p>🍀 【炫彩蛋】 N: 20% | R: 40% | SR: 40% | SSR: 0%</p>
              <p>🍀 【闪耀霓虹蛋】 R: 40% | SR: 45% | SSR: 15% (招财、月猫、光龙、宝石鲸)</p>
            </div>
          </div>

          {/* DRESSER WARDROBE TAB SCREEN */}
          <div 
            style={{ display: activeTab === 'wardrobe' ? 'flex' : 'none', width: `${CANVAS_WIDTH}px`, height: `${CANVAS_HEIGHT}px` }}
            className="relative mx-auto rounded-3xl overflow-hidden border-[6px] border-[#54402e] bg-[#faf3e8] p-3 shadow-2xl flex flex-col justify-between text-[#54402e]"
          >
            <div className="absolute inset-0 pointer-events-none scanlines z-20 rounded-2xl opacity-40"></div>

            <div className="z-10">
              <span className="text-[9.5px] font-black text-[#da7757] block uppercase tracking-wider text-center mb-1">👕 衣橱试衣间 & 点卡杂货铺</span>
              
              {/* Category tabs selector bar */}
              <div className="grid grid-cols-5 gap-1 bg-[#eddcc9] p-1 rounded-xl border-2 border-[#8a6e55] mb-1.5">
                {[
                  { cat: 'headwear' as const, label: '👒' },
                  { cat: 'clothing' as const, label: '👚' },
                  { cat: 'collar' as const, label: '🔔' },
                  { cat: 'effect' as const, label: '✨' },
                  { cat: 'background' as const, label: '🚀' }
                ].map(item => (
                  <button
                    key={item.cat}
                    onClick={() => { setCurrentDresserCategory(item.cat); sound.playClick(); }}
                    className={`py-1 text-center transition-all font-black text-[10px] rounded-lg ${
                      currentDresserCategory === item.cat 
                        ? 'bg-[#da7757] text-[#ffebeb] border border-[#54402e] shadow-sm scale-102' 
                        : 'text-[#8a6e55] hover:text-[#54402e]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shop items array layout */}
            <div className="z-10 flex-grow max-h-[160px] overflow-y-auto scrollbar-thin pr-1 my-1">
              <div className="grid grid-cols-2 gap-1.5">
                {COSMETIC_ITEMS.filter(x => x.category === currentDresserCategory).map(item => {
                  const isUnlocked = unlockedCosmetics.includes(item.id);
                  const isEquipped = activePet[currentDresserCategory] === item.id;
                  
                  return (
                    <div 
                      key={item.id} 
                      className={`bg-[#faf6f0] border-2 rounded-xl p-1.5 flex items-center justify-between transition-all select-none text-[#54402e] ${
                        isEquipped 
                          ? 'border-[#da7757] bg-[#fbf5ee] shadow-[0_0_6px_rgba(218,119,87,0.3)]' 
                          : 'border-[#d5c5b5] hover:bg-[#faf5ee]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-2xl">{item.emoji}</span>
                        <div className="truncate w-14">
                          <p className="text-[8px] font-black text-[#54402e] leading-tight truncate">{item.name}</p>
                          <p className="text-[7px] text-[#da7757] font-mono mt-0.5 font-bold">魅力 +{item.charmBonus}</p>
                        </div>
                      </div>

                      <div>
                        {isUnlocked ? (
                          <button
                            onClick={() => {
                              if (isEquipped) {
                                handleEquipCosmetic(currentDresserCategory, 'none');
                              } else {
                                handleEquipCosmetic(currentDresserCategory, item.id);
                              }
                            }}
                            className={`px-2 py-1 text-[7.5px] font-black rounded-lg ${
                              isEquipped 
                                ? 'bg-[#da7757] border border-[#54402e] text-white shadow-sm' 
                                : 'bg-[#eadecf] hover:bg-[#eddcc9] text-[#54402e] border border-[#8a6e55] shadow-sm'
                            }`}
                          >
                            {isEquipped ? '脱下' : '穿戴'}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBuyCosmetic(item.id, item.price, item.charmBonus)}
                            className="bg-[#faf6f0] hover:bg-[#eadecf] text-[#bf4324] border border-[#8a6e55] px-1.5 py-1 text-[8px] font-bold rounded-lg flex items-center gap-0.5 justify-center leading-none shadow-sm"
                          >
                            <span>🎟️</span><span>{item.price}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Consumables convenience store items */}
            <div className="z-10 my-1 ">
              <span className="text-[8px] font-black text-[#da7757] block uppercase tracking-wider mb-1">🛒 柴米油盐及宝贝护理杂货柜</span>
              
              <div className="grid grid-cols-5 gap-1 select-none">
                {[
                  { key: 'can' as const, label: '罐头', price: 1, desc: '饱食+25', emoji: '🥫' },
                  { key: 'soap' as const, label: '香皂', price: 1, desc: '清洁+25', emoji: '🧼' },
                  { key: 'toy' as const, label: '毛线', price: 1, desc: '亲密+25', emoji: '🧶' },
                  { key: 'energy' as const, label: '精力水', price: 2, desc: '精力+50', emoji: '🧪' },
                  { key: 'medicine' as const, label: '理疗药', price: 2, desc: '健康+40', emoji: '💊' }
                ].map(shopItem => (
                  <button
                    key={shopItem.key}
                    onClick={() => handleBuyConsumable(shopItem.key, shopItem.price)}
                    className="bg-[#faf6f0] border-2 border-[#8a6e55] hover:bg-[#eddcc9] text-[#54402e] py-1 rounded-xl text-center active:scale-95 transition-all flex flex-col items-center justify-between min-h-[54px] shadow-sm"
                  >
                    <span className="text-sm block">{shopItem.emoji}</span>
                    <span className="text-[7.5px] font-black font-mono text-[#8a6e55] leading-tight block truncate w-full px-0.5">{shopItem.label}</span>
                    
                    <span className="text-[7.5px] font-mono text-[#bf4324] leading-none block font-black border border-[#8a6e55] rounded px-1 py-0.5 bg-[#fcf8f2] mt-1 select-none">
                      🎟️x{shopItem.price}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Lower Physical Control deck with cute styled arcade key layouts */}
        <div className="bg-[#eddcc9] px-4 pt-4.5 pb-5 space-y-4 border-t-4 border-[#54402e]" id="console_physical_controllers">
          
          {activeTab === 'pinball' ? (
            <>
              {/* Bet size adjust section */}
              <div className="bg-[#faf6f0] p-3 rounded-2xl border-3 border-[#54402e] flex items-center justify-between shadow-[3px_3px_0px_#54402e]">
                <div className="leading-tight">
                  <span className="text-[10px] font-black text-[#bf4324] block uppercase tracking-wider font-sans">单次投入 (BET 💎)</span>
                  <span className="text-[11px] text-[#8a6e55] font-bold block">{bet} 颗弹珠</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    disabled={isPlaying}
                    onClick={handleMinusBet}
                    className="w-9 h-9 rounded-full bg-[#fcf8f2] border-2 border-[#54402e] hover:bg-[#eddcc9] text-[#54402e] font-extrabold flex items-center justify-center shadow-[1.5px_1.5px_0px_#54402e] disabled:opacity-50 transition-all active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <div className="bg-[#faf5ee] rounded-xl px-4 py-1.5 border-2 border-[#54402e] min-w-[55px] text-center shadow-inner">
                    <span className="font-mono text-sm font-black text-[#bf4324]">{bet}</span>
                  </div>

                  <button
                    disabled={isPlaying}
                    onClick={handlePlusBet}
                    className="w-9 h-9 rounded-full bg-[#fcf8f2] border-2 border-[#54402e] hover:bg-[#eddcc9] text-[#54402e] font-extrabold flex items-center justify-center shadow-[1.5px_1.5px_0px_#54402e] disabled:opacity-50 transition-all active:translate-x-[1.5px] active:translate-y-[1.5px] active:shadow-none"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                
                <button
                  disabled={isPlaying}
                  onClick={() => {
                    setBet(marbles);
                    sound.playClick();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#f5c35b] border-2 border-[#54402e] text-[10px] font-black text-[#54402e] uppercase tracking-wider shadow-[2px_2px_0px_#54402e] hover:bg-[#eeb13b] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all disabled:opacity-50"
                >
                  梭哈 ALL
                </button>
              </div>

              {/* Core play launchers grid controls */}
              <div className="grid grid-cols-12 gap-3.5 pb-0.5 items-center">
                
                {/* Llit Target multiplier challenge mode selector (ReadOnly Badge style) */}
                <div className="col-span-4 space-y-1.5 text-center">
                  <label className="text-[9.5px] font-black text-[#bf4324] uppercase tracking-widest block font-sans">当前倍率</label>
                  <div className={`h-15 rounded-2xl border-3 flex flex-col items-center justify-center transition-all shadow-[3px_3px_0px_#54402e] ${
                    hasStarted 
                      ? 'bg-[#faf6f0] border-2 border-[#da7757] text-[#54402e] shadow-md' 
                      : 'bg-[#faf6f0] border-2 border-[#54402e] text-[#8a6e55] shadow-inner'
                  }`}>
                    {hasStarted ? (
                      <>
                        <span className="text-xl font-black text-[#bf4324] font-mono tracking-wider animate-bounce-slow">
                          {multiplierMode}x
                        </span>
                        <span className="text-[7px] text-[#da7757] font-bold uppercase tracking-widest leading-none">倍率已锁定</span>
                      </>
                    ) : (
                      <>
                        <span className="text-lg font-black text-[#cbb8bf] font-mono">
                          ?
                        </span>
                        <span className="text-[7.5px] text-[#8a6e55] font-semibold leading-none">待点击</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Central Round LAUNCH & CHARGING trigger action key button */}
                <div className="col-span-4 flex flex-col items-center">
                  <button
                    disabled={isPlaying}
                    onClick={hasStarted ? () => {
                      if (marbles < 5) {
                        sound.playLose();
                        spawnFloatingText(200, 300, "余球不足！", "#bf4324");
                        return;
                      }
                      // Append 10 marbles (or up to remaining marbles)
                      const addAmount = Math.min(10, marbles - bet);
                      if (addAmount <= 0) {
                        sound.playLose();
                        spawnFloatingText(200, 300, "已达最大投注！", "#bf4324");
                        return;
                      }
                      setBet(prev => prev + addAmount);
                      sound.playClick();
                      spawnFloatingText(200, 300, `追加投注 +${addAmount}! 💰`, "#3c765c");
                    } : handleStartGame}
                    className={`w-15 h-15 rounded-full font-black text-center text-[10px] tracking-wide flex flex-col items-center justify-center border-3 border-[#54402e] outline-none transition-all ${
                      isPlaying 
                        ? 'bg-[#eadecf] border-[#54402e]/40 text-[#8a6e55] cursor-not-allowed shadow-inner' 
                        : !hasStarted
                          ? 'bg-[#da7757] hover:bg-[#bf4324] text-white shadow-[3px_4px_0px_#54402e] active:shadow-none active:translate-x-[3px] active:translate-y-[4px]'
                          : 'bg-[#f5c35b] hover:bg-[#eeb13b] text-[#54402e] shadow-[3px_4px_0px_#54402e] active:shadow-none active:translate-x-[3px] active:translate-y-[4px]'
                    }`}
                  >
                    {!hasStarted ? (
                      <>
                        <Play className="w-5 h-5 text-white fill-current mb-0.5 animate-pulse" />
                        <span className="leading-none text-[8.5px]">开始游戏</span>
                      </>
                    ) : (
                      <>
                        <Coins className="w-5 h-5 text-yellow-100 fill-current mb-0.5" />
                        <span className="leading-none text-[8.5px]">追加 +10</span>
                      </>
                    )}
                  </button>
                  <span className="text-[8.5px] text-[#da7757] mt-1.5 font-bold block uppercase tracking-wider font-sans">
                    {!hasStarted ? "STARTER" : "ADDCOIN"}
                  </span>
                </div>

                {/* Physical slider bar for pulling back the launcher spring */}
                <div className="col-span-4 space-y-1.5 text-center">
                  <label className="text-[9.5px] font-black text-[#bf4324] uppercase tracking-widest block font-sans">拉杆 PUSH 🚀</label>
                  <div className="bg-[#faf6f0] border-3 border-[#54402e] p-1.5 rounded-2xl shadow-[3px_3px_0px_#54402e] flex flex-col items-center h-15 justify-center">
                    <input
                      type="range"
                      min="0"
                      max="50"
                      step="1"
                      value={plungerPull}
                      disabled={isPlaying}
                      onChange={(e) => setPlungerPull(parseInt(e.target.value, 10))}
                      onMouseUp={() => { if (plungerPull > 5) triggerLaunch(); }}
                      onTouchEnd={() => { if (plungerPull > 5) triggerLaunch(); }}
                      className="w-full h-5 accent-[#da7757] bg-transparent outline-none cursor-pointer disabled:opacity-50"
                    />
                    <span className="text-[8.5px] font-mono text-[#da7757] font-black">{Math.round((plungerPull / 50) * 100)}%</span>
                  </div>
                </div>

              </div>
            </>
          ) : (
            <>
              {/* Pet control deck (Exchange system and Breeder Statistics) */}
              <div className="bg-[#faf6f0] p-3 rounded-2xl border-3 border-[#54402e] shadow-[3px_3px_0px_#54402e] flex flex-col gap-2 text-[#54402e]">
                <div className="flex justify-between items-center px-1">
                  <div className="leading-tight">
                    <span className="text-[10px] font-black text-[#bf4324] block uppercase tracking-wider">🏪 街机物资兑换中心</span>
                    <span className="text-[8px] text-[#8a6e55] block">使用盈余弹珠换取宠物的点卡</span>
                  </div>
                  <span className="text-lg">💰</span>
                </div>

                <div className="bg-[#eddcc9] rounded-xl p-2.5 border-2 border-[#54402e] flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[7.5px] text-[#da7757] font-bold block">兑换公式 Formula</span>
                    <span className="text-xs font-mono font-black text-[#54402e] flex items-center gap-1">
                      35 <span className="text-[#bf4324]">🔮 弹珠</span> ➔ 1 <span className="text-[#3c765c]">🎟️ 点卡</span>
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      if (marbles < 35) {
                        sound.playLose();
                        spawnFloatingText(200, 300, "最少需 35 颗弹珠 🔮!", "#bf4324");
                        return;
                      }
                      setMarbles(prev => prev - 35);
                      setScoreCards(prev => prev + 1);
                      sound.playClick();
                      addPetLog(`🛒 兑换中心：你消耗了 35 颗弹珠 🔮，兑换了 1 张 🎟️ 积分点卡！`);
                      spawnFloatingText(220, 240, "兑换成功！ 🎟️ +1", "#3c765c");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#da7757] hover:bg-[#bf4324] text-white font-black text-[10px] border-2 border-[#54402e] shadow-[2px_2px_0px_#54402e] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all"
                  >
                    确认兑换 Exchange ➔
                  </button>
                </div>
              </div>

              {/* Useful quick tips row */}
              <div className="grid grid-cols-2 gap-2 text-center text-[9px] text-[#8a6e55] leading-tight">
                <div className="p-2 bg-[#faf6f0] border border-[#d5c5b5] rounded-xl">
                  💡 <strong>弹珠赚卡极速：</strong> 在弹珠台获得 15 分的倍数得分，每满 15 分即送 1 张卡！
                </div>
                <div className="p-2 bg-[#faf5ee] border border-[#eadecf] rounded-xl">
                  🐱 <strong>爱心照料：</strong> 随时为宠物维持温饱与清洁，等级越高，外形也会不断进化哦！
                </div>
              </div>
            </>
          )}

          {/* Quick Stats Trigger Drawer, Achievements, & Data Reset line buttons */}
          <div className="pt-2 border-t border-[#dfcfc9] flex justify-between gap-4 text-center">
            <button 
              onClick={() => setShowStatsModal(true)}
              className="text-[#8a6e55] hover:text-[#da7757] text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#8a6e55]" />
              生涯街机指标
            </button>

            <button 
              onClick={handleResetGame}
              className="text-[#8a6e55] hover:text-[#bf4324] text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              清空重置数据
            </button>
          </div>

          {/* Faucet auto refill indicator if balance drops */}
          {marbles < 10 && !isPlaying && (
            <div className="bg-[#faf6f0] border-2 border-[#da7757] rounded-xl p-2.5 text-center animate-bounce-slow">
              <span className="text-[10px] font-black text-[#bf4324] block mb-0.5 font-sans">⚠️ 弹珠资产过低</span>
              <button
                onClick={() => {
                  setMarbles(150);
                  sound.playClick();
                  spawnFloatingText(160, 200, "补给已到达! +150", "#3c765c");
                }}
                className="w-full py-1 bg-[#da7757] hover:bg-[#bf4324] text-white rounded-lg text-[10px] font-black shadow border border-[#54402e] transition-colors"
              >
                即刻补给 150 颗弹珠 💎
              </button>
            </div>
          )}

        </div>

      </main>

      {/* Rules directions modal popup dialog */}
      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#232738]/85 backdrop-blur-sm">
          <div className="bg-[#faebe6] border-4 border-[#2c2f3d] rounded-[28px] max-w-sm w-full p-5 relative shadow-2xl text-[#564946]">
            <button
              onClick={() => setShowHelp(false)}
              className="absolute top-4.5 right-4.5 text-[#864d61] hover:text-rose-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 mb-3 pt-0.5">
              <div className="p-1.5 bg-[#ff72b6] rounded-lg">
                <Info className="w-4 h-4 text-white" />
              </div>
              <h2 className="text-sm font-black text-[#864d61] uppercase tracking-wider">霓虹弹珠台玩法指南</h2>
            </div>

            <div className="space-y-3 text-[11px] leading-relaxed text-[#6c5955]">
              <div>
                <h3 className="font-black text-[#864d61] text-xs">🎮 亮灯挑战规则</h3>
                <p>设置初始投注（最少 5 颗弹珠），点击“开始游戏”后，系统将在 <strong>2x, 4x, 6x, 8x, 10x</strong> 中随机抽取一个倍率并自动点亮对应槽位！</p>
                <ul className="list-disc list-inside space-y-0.5 ml-1 mt-0.5 text-slate-500">
                  <li><span className="text-[#059669] font-bold">2x 挑战位</span>: 点亮中间 4 个开阔通道。</li>
                  <li><span className="text-[#3b82f6] font-bold">4x/6x/8x 挑战位</span>: 点亮 3 或 2 个合适位置。</li>
                  <li><span className="text-[#ec4899] font-bold">10x 终极挑战</span>: 仅点亮两端倾斜概率极小的槽位。</li>
                </ul>
              </div>

              <div>
                <h3 className="font-black text-[#864d61] text-xs">🕹️ 追加与发射</h3>
                <p>在倍率抽取锁定后，你可以继续使用加号 <strong>+</strong> 或点击 <strong>“追加 +10”</strong> 来增加本轮投注。准备就绪后，<strong>向下滑动右侧“拉杆”</strong> 或 <strong>按住键盘“空格键”</strong> 蓄力送手，即可发射钢珠！初始按钮不再直接发射，只有物理拉杆/空格蓄力才能控制小球出发与力度。</p>
              </div>

              <div>
                <h3 className="font-black text-[#864d61] text-xs">💎 彩奖与 🎟️ 积分卡奖励</h3>
                <p>滚落进亮蓝灯通道，可成功赢得 <span className="font-bold text-[#ec4899]">"总投注物 × 挑战倍率"</span> 巨大返奖！如果跌落暗空槽则不耗弹珠，但首发投注折损。</p>
                <div className="mt-1.5 p-2 bg-[#fff2f6] rounded-xl border border-[#ffd1df] text-[10px] text-[#ff3282]">
                  ⭐ <strong>积分卡极速获取：</strong>单轮中奖得分<strong>是 15 的倍数时，每 15 分都会赠送 1 张 🎟️!</strong>
                  <div className="mt-1 text-[#6c5955] flex flex-col gap-0.5 pl-1.5 list-none">
                    <span>• 0分或仅10分 ➔ 🎟️ 0张</span>
                    <span>• 得 20分 ➔ 🎟️ <strong>1 张</strong> (满15分)</span>
                    <span>• 得 30分 ➔ 🎟️ <strong>2 张</strong> (满30分)</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[#dfcfc9] flex justify-end">
                <button
                  onClick={() => setShowHelp(false)}
                  className="px-4 py-1.5 bg-[#faebe6] border-2 border-[#dfcfc9] text-[#864d61] font-black text-[10px] rounded-lg hover:bg-[#ebd0c9]"
                >
                  开始挑战
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stats modal popup dialog */}
      {showStatsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#232738]/85 backdrop-blur-sm">
          <div className="bg-[#faebe6] border-4 border-[#2c2f3d] rounded-[28px] max-w-sm w-full p-5 relative shadow-2xl text-[#564946]">
            <button
              onClick={() => setShowStatsModal(false)}
              className="absolute top-4.5 right-4.5 text-[#864d61] hover:text-rose-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 mb-4 pt-0.5">
              <div className="p-1.5 bg-[#ff72b6] rounded-lg">
                <Award className="w-4 h-4 text-white" />
              </div>
              <h2 className="text-sm font-black text-[#864d61] uppercase tracking-wider">生涯街机成就指标</h2>
            </div>

            <div className="space-y-4 text-[11px] leading-relaxed text-[#6c5955]">
              {/* Stats metric dashboard values */}
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-[#faebe6] p-2 rounded-xl border border-[#dfcfc9] shadow-sm">
                  <span className="text-[8px] text-[#a28882] font-black uppercase block mb-0.5">累计局数</span>
                  <span className="text-xs font-black text-[#864d61] font-mono">{stats.totalSpins}</span>
                </div>
                <div className="bg-[#faebe6] p-2 rounded-xl border border-[#dfcfc9] shadow-sm">
                  <span className="text-[8px] text-[#a28882] font-black uppercase block mb-0.5">触碰弹簧钉</span>
                  <span className="text-xs font-black text-[#864d61] font-mono">{stats.bumperHits} 次</span>
                </div>
                <div className="bg-[#faebe6] p-2 rounded-xl border border-[#dfcfc9] shadow-sm">
                  <span className="text-[8px] text-[#a28882] font-black uppercase block mb-0.5">单笔最高赢回</span>
                  <span className="text-xs font-black text-[#059669] font-mono">{stats.maxCoinsWon ? `${stats.maxCoinsWon}` : '0'}</span>
                </div>
                <div className="bg-[#faebe6] p-2 rounded-xl border border-[#dfcfc9] shadow-sm">
                  <span className="text-[8px] text-[#a28882] font-black uppercase block mb-0.5">最高命中倍率</span>
                  <span className="text-xs font-black text-[#ec4899] font-mono">{stats.maxMultiplierHit ? `${stats.maxMultiplierHit}x` : '0x'}</span>
                </div>
              </div>

              {/* Achievements dynamic check badge display */}
              <div className="space-y-1.5 pt-2 border-t border-[#dfcfc9]">
                <span className="text-[9px] font-black text-[#865d56] block uppercase tracking-wider mb-1">荣誉解锁奖章</span>
                <div className="max-h-[160px] overflow-y-auto space-y-1.5 pr-1">
                  {achievements.map((ach) => (
                    <div 
                      key={ach.id}
                      className={`p-1.5 rounded-lg border flex items-center justify-between text-[10px] ${
                        ach.unlocked 
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                          : 'bg-[#faebe6] text-[#dfcfc9] border-[#dfcfc9] opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <Flame className={`w-3.5 h-3.5 ${ach.unlocked ? 'text-amber-500 fill-amber-500' : 'text-[#dfcfc9]'}`} />
                        <div>
                          <span className="font-bold block text-[10px] leading-tight">{ach.title}</span>
                          <span className="text-[8px] block opacity-70">{ach.desc}</span>
                        </div>
                      </div>
                      {ach.unlocked && (
                        <span className="text-[8px] font-black text-emerald-600 bg-emerald-100/60 px-1 py-0.2 rounded-full uppercase scale-85">已解锁</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-[#dfcfc9] flex justify-end">
                <button
                  onClick={() => setShowStatsModal(false)}
                  className="px-4 py-1.5 bg-[#faebe6] border-2 border-[#dfcfc9] text-[#864d61] font-black text-[10px] rounded-lg hover:bg-[#ebd0c9]"
                >
                  关闭
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Humble brand visuals note */}
      <footer className="mt-4 text-center">
        <p className="text-[10px] text-[#865d56] font-medium max-w-xs mx-auto opacity-75">
          物理弹珠台休闲娱乐。请放心，所有结算不包含真实金币交易。
        </p>
      </footer>

    </div>
  );
}
