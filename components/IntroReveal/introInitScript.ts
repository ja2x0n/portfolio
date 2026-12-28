export const INTRO_STORAGE_KEY = "portfolio-intro-seen";

/**
 * 첫 페인트 전에 인트로 재생 여부를 결정하는 동기 스크립트.
 * 세션 내 이미 봤거나 모션 감소 환경이면 커튼이 깜빡이지 않도록 pending 을 달지 않는다.
 */
export const INTRO_INIT_SCRIPT = `try{if(!sessionStorage.getItem("${INTRO_STORAGE_KEY}")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.dataset.intro="pending"}}catch{}`;
