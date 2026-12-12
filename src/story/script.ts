// STORY.md의 대사를 코드로 옮긴 것. 대사를 고칠 때는 STORY.md와 같이 고친다.
import type { BossId } from '../core/types';
import type { Backdrop, Expr, Speaker } from '../art/figures';

export interface Line {
  who: Speaker;
  text: string;
  expr?: Expr;
  stage?: boolean;
  bg?: Backdrop;
}

export interface Scene {
  id: string;
  bg: Backdrop;
  lines: Line[];
}

const G = (text: string, expr: Expr = 'normal'): Line => ({ who: 'geumrye', text, expr });
const S = (text: string, expr: Expr = 'normal'): Line => ({ who: 'saja', text, expr });
const O = (text: string): Line => ({ who: 'owner', text });
const Y = (text: string): Line => ({ who: 'oldman', text });
const K = (who: BossId, text: string): Line => ({ who, text });
const N = (text: string, bg?: Backdrop): Line => ({ who: 'narr', text, stage: true, bg });

export const NAMES: Record<string, string> = {
  geumrye: '금례', saja: '사자', owner: '주인', oldman: '영감', sunja: '순자', narr: '',
  jingwang: '진광대왕', chogang: '초강대왕', songje: '송제대왕', ogwan: '오관대왕',
  yeomra: '염라대왕', byeonseong: '변성대왕', taesan: '태산대왕', jeonryun: '전륜대왕',
};

export const OPENING: Scene = {
  id: 'opening', bg: 'hall', lines: [
    N('노인정. 형광등. 카드 넘기는 소리.'),
    G('스트레이트. 다들 돈 내놔.', 'smug'),
    { who: 'sunja', text: '언니는 무슨 패가 맨날 그렇게 들어와.' },
    G('패가 들어오는 게 아니라 내가 부르는 거야.', 'smug'),
    N('금례가 판돈을 끌어모으다 그대로 옆으로 쓰러진다.', 'black'),
    N('안개. 끝이 안 보이는 길.', 'road'),
    S('윤금례 님 맞으시죠? 1954년생, 모시러 왔…'),
    S('…어?', 'panic'),
    G('어? 뭐가 어야.', 'grumpy'),
    S('모셔 와야 할 분이… 옆 동네 윤금례 님이셨네요.', 'panic'),
    G('그럼 돌려보내.', 'grumpy'),
    S('그게, 명부를 까마귀가 물고 날아가서요.', 'panic'),
    S('서류가 없으면 심판을 다 받으셔야 해요. 일곱 번, 마지막에 한 번 더.'),
    S('그리고 이승에선 지금 심폐소생술 중이세요. 여기 49일이 거기선 몇 분이라, 서두르셔야 해요.'),
    G('심판은 뭘로 하는데.'),
    S('요즘은… 카드로 합니다.'),
    G('카드? 내가?', 'smug'),
  ],
};

export const KING_INTRO: Record<BossId, Line[]> = {
  jingwang: [K('jingwang', '첫 심판이다. 긴장되느냐.'), G('손이 한 장 모자라는데? 이거 사기 아냐?', 'grumpy'), K('jingwang', '첫 심판은 원래 그렇다.')],
  chogang: [K('chogang', '이 강을 건너면 돌아갈 수 없다. 버리는 것도 한 번뿐이다.'), G('인생도 그랬어.')],
  songje: [K('songje', '저승에 벼슬은 없다. 왕도 신하도 여기선 종잇장이지.'), G('그럼 당신은 뭔데.', 'grumpy'), K('songje', '…나는 예외다.')],
  ogwan: [K('ogwan', '네 업을 저울에 달아 보자. 족보도 반만 쳐주마.'), G('저울 눈금 좀 보자. 손가락 올려놨지?', 'grumpy')],
  yeomra: [K('yeomra', '내가 염라다. 같은 변명은 두 번 안 통한다.'), G('변명 아니고 실력이야.', 'smug')],
  byeonseong: [K('byeonseong', '오늘은 {suit}가 싫다. 이유는 없다.'), G('우리 영감도 그랬어. 이유 없이 클로버를 싫어했지.')],
  taesan: [K('taesan', '쌓으려면 태산만큼 쌓아라. 다섯 장 아래로는 안 받는다.'), G('늙은이 손목 생각도 좀 해.', 'grumpy')],
  jeonryun: [
    K('jeonryun', '바퀴가 한 번 돌면 다음 생이다. 이번이 마지막 판이다.'),
    K('jeonryun', '오늘은 {borrowed}의 규칙도 함께 건다.'),
    G('알아. 누가 옆에 앉는지도 알고.'),
    Y('패 좀 보여 줘 봐.'),
    G('훈수 두면 죽어.', 'grumpy'),
    Y('이미 죽었어.'),
  ],
};

export const KING_CLEAR: Record<BossId, Line[]> = {
  jingwang: [K('jingwang', '…다음 대왕한테 조심하라고 일러두마.')],
  chogang: [K('chogang', '강물이 차지 않더냐.'), G('내 손이 더 차.', 'smug')],
  songje: [K('songje', '숫자만으로 이기다니. 장사꾼이었느냐.'), G('생선 팔았어. 사십 년.', 'smug')],
  ogwan: [K('ogwan', '저울이 고장 났나 보군.'), G('시장 저울은 내가 제일 잘 봐.', 'smug')],
  yeomra: [K('yeomra', '…이름이 뭐라 했지.'), G('윤금례. 적어 둬. 명부 또 잃어버리지 말고.', 'smug')],
  byeonseong: [K('byeonseong', '내일은 다른 게 싫을 거다.')],
  taesan: [K('taesan', '…주막 주인이 너를 기다린다더라.')],
  jeonryun: [],
};

// 주막 장면: [반전 전, 반전 후]
export const INN: Record<number, [Line[], Line[]]> = {
  1: [
    [S('통과하셨어요! 사실 첫 판에 떨어지실 줄…'), G('그 말 끝까지 해 봐.', 'grumpy'), O('국밥 한 그릇 하고 가요. 노잣돈은 나중에 줘도 되고.'), G('…저 양반 목소리 어디서 들어 봤는데.')],
    [Y('국밥 식기 전에 와. 이번 판도 지켜볼게.')],
  ],
  2: [
    [G('주인 양반, 고향이 어디유.'), O('저 아래 시장통이요.'), G('시장통 어디.'), N('주인이 국자를 떨어뜨린다.'), O('…국 식어요.')],
    [Y('국자 또 떨어뜨렸다. 당신 보면 손이 떨려.')],
  ],
  3: [
    [S('까마귀가 명부를 물고 간 날요, 이상하게 주막 쪽으로 날아갔대요.'), G('그걸 왜 이제 말해.', 'grumpy'), S('저도 방금 들었어요!', 'panic')],
    [S('까마귀는 아직도 못 찾았어요. 영감님은 모른 척하시고요.')],
  ],
  4: [
    [O('카드 쥐는 손이 예전 그대로네.'), G('예전?'), O('…아니, 손이 곱다고요.')],
    [Y('손이 예전 그대로네. 이번엔 진짜로 하는 말이야.')],
  ],
  5: [
    [N('주막 벽에 오래된 카드 한 장. 하트 퀸, 귀퉁이가 접혔다.'), G('이거 귀퉁이 접힌 거… 우리 영감이 맨날 이렇게 접어 놨는데.'), N('주인은 대답 없이 그릇만 닦는다.')],
    [Y('그 퀸 아직 붙여 놨어. 떼면 당신 올 때 못 알아볼까 봐.')],
  ],
  6: [
    [S('하나만 여쭤봐도 돼요? 영감님이랑 카드 자주 치셨어요?'), G('매일 밤. 지는 사람이 설거지.'), S('그럼 할머니가 맨날 이기셨겠네요.'), G('아니. 그 양반이 일부러 졌어.'), N('주막 안쪽에서 그릇 떨어지는 소리.')],
    [Y('일부러 진 거 아니야. 당신이 센 거지.'), G('거짓말은 여전하네.', 'smug')],
  ],
};

export const REVEAL_FULL: Line[] = [
  N('주인이 삿갓을 벗는다.'),
  G('…만복이?'),
  Y('오랜만이네, 금례야.'),
  G('십 년 만에 나타나서 한다는 소리가 그거야?', 'grumpy'),
  S('죄송해요! 제가 서류를 바꿨어요. 이분이 하도 졸라서…', 'panic'),
  Y('한 판만 더 치고 싶었어. 진짜 딱 한 판.'),
  N('금례가 한참 말이 없다.'),
  G('…그럼 마지막 판은 제대로 쳐야지.'),
  Y('전륜대왕한테 허락받았어. 마지막 심판은 내가 옆에 앉는다.'),
];

export const REVEAL_SHORT: Line[] = [Y('또 왔네. 이번엔 이기고 가.'), G('옆에나 앉아.')];

export const ENDING: Scene = {
  id: 'ending', bg: 'court', lines: [
    K('jeonryun', '바퀴를 돌린다.'),
    Y('천천히 와. 판 깔아 놓고 기다릴게.'),
    G('이번엔 일부러 지지 마.'),
    Y('…들켰네.'),
    N('하얗게 밝아진다. 노인정 천장. 형광등.', 'hall'),
    { who: 'sunja', text: '언니! 언니 방금 숨 멈췄다가…' },
    G('내 패 누가 건드렸어?', 'grumpy'),
    { who: 'sunja', text: '죽다 살아나서 한다는 소리가!' },
    G('죽긴 누가 죽어. 판 다시 깔아.', 'smug'),
    N('금례가 카드를 섞다가 하트 퀸 귀퉁이를 꾹 접는다.'),
  ],
};

export function hellLines(ante: number, runCount: number): Line[] {
  const special: Record<number, Line[]> = {
    2: [G('또 너야?', 'grumpy')],
    3: [S('이번엔 서류에 도장 두 번 찍었어요.')],
    5: [G('저승도 행정이 엉망이네.', 'grumpy')],
    10: [S('저 이제 정식으로 할머니 담당이에요.')],
    20: [G('너 진급은 했냐.'), S('…아직요.', 'panic')],
  };
  let lines: Line[];
  if (special[runCount]) lines = special[runCount];
  else if (ante === 1) lines = [S('첫 판은… 원래 다들 그래요.')];
  else if (ante <= 3) lines = [S('강은 건너셨는데.')];
  else if (ante <= 6) lines = [S('반은 오셨어요! 반은요!')];
  else if (ante === 7) lines = [S('한 번만 더 하면 주막 주인이… 아, 아니에요.', 'panic')];
  else lines = [Y('괜찮아. 덕분에 한 판 더 치잖아.')];
  return [...lines, S('서류 다시 접수할게요. 첫날로 돌아가세요.')];
}
