/**
 * 한국어 받침(종성) 판별 기반 자동 조사 처리 엔진
 * 지원 패턴: {var:은는}, {var:이가}, {var:을를}, {var:와과}, {var:으로로}, {var:아야}
 */

const JOSA_PAIRS = {
  은는: ['은', '는'],
  이가: ['이', '가'],
  을를: ['을', '를'],
  와과: ['과', '와'],
  으로로: ['으로', '로'],
  아야: ['아', '야'],
};

/**
 * 문자열 마지막 유효 글자의 받침(종성) 여부를 반환
 * @param {string} word
 * @returns {{ hasBatchim: boolean, isRieul: boolean }}
 */
export function inspectBatchim(word) {
  if (!word) return { hasBatchim: false, isRieul: false };
  const cleaned = String(word).replace(/[\s)\]}"'.,!?]+$/g, '');
  if (!cleaned) return { hasBatchim: false, isRieul: false };

  const lastChar = cleaned[cleaned.length - 1];
  const code = lastChar.charCodeAt(0);

  // 완성형 한글 (가 ~ 힣)
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    return { hasBatchim: jong !== 0, isRieul: jong === 8 };
  }

  // 숫자 한국어 발음 기준 (0,1,3,6,7,8 받침 있음 / 1,7,8 ㄹ 받침)
  if (lastChar >= '0' && lastChar <= '9') {
    const hasBatchim = '013678'.includes(lastChar);
    const isRieul = '178'.includes(lastChar);
    return { hasBatchim, isRieul };
  }

  // 영문자 끝소리 근사 (l, m, n, r 등)
  const lower = lastChar.toLowerCase();
  if (lower >= 'a' && lower <= 'z') {
    const isRieul = lower === 'l' || lower === 'r';
    const hasBatchim = 'lmnrkpbt'.includes(lower);
    return { hasBatchim, isRieul };
  }

  return { hasBatchim: false, isRieul: false };
}

/**
 * 단어에 적절한 한국어 조사를 붙여 반환
 * @param {string} word
 * @param {keyof typeof JOSA_PAIRS} josaKey
 */
export function attachJosa(word, josaKey) {
  const pair = JOSA_PAIRS[josaKey];
  if (!pair) return word;
  const { hasBatchim, isRieul } = inspectBatchim(word);
  if (josaKey === '으로로') {
    return word + (hasBatchim && !isRieul ? pair[0] : pair[1]);
  }
  return word + (hasBatchim ? pair[0] : pair[1]);
}

/**
 * 템플릿 문자열 포맷팅: "{target:을를} 공격해 {dmg}의 피해를 입혔다!"
 * @param {string} template
 * @param {Record<string, string | number>} params
 */
export function formatKoreanTemplate(template, params = {}) {
  return template.replace(/\{([a-zA-Z0-9_]+)(?::([가-힣]+))?\}/g, (_, key, josa) => {
    const raw = params[key];
    if (raw === undefined || raw === null) return `{${key}}`;
    const str = String(raw);
    return josa ? attachJosa(str, josa) : str;
  });
}
