import { init, $, $$, db, user, busy, attempt } from './common.js';

export function authErrorMessage(error) {
  const code = error?.code || '';
  const message = error?.message || '';
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) return '이메일 인증이 완료되지 않았습니다. 받은 메일에서 인증 링크를 눌러 주세요.';
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 틀렸습니다.';
  if (['user_already_exists','email_exists'].includes(code) || /already registered|already exists/i.test(message)) return '이미 가입된 이메일입니다. 로그인해 주세요.';
  if (code === 'weak_password' || /password.*(weak|least|contain)/i.test(message)) return '비밀번호가 보안 기준에 맞지 않습니다. 영문 대문자와 숫자를 포함해 10자 이상으로 입력해 주세요.';
  if (/rate_limit|over_request|over_email|over_sms/.test(code) || /rate limit|too many|after.*seconds/i.test(message)) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  if (/email_address_invalid|email_address_not_authorized/.test(code) || /invalid email|email.*invalid/i.test(message)) return '사용할 수 없는 이메일 주소입니다. 주소를 확인해 주세요.';
  if (code === 'signup_disabled' || /signups not allowed/i.test(message)) return '현재 회원가입이 일시 중단되어 있습니다. 잠시 후 다시 이용해 주세요.';
  if (code === 'user_banned') return '이용이 제한된 계정입니다. 관리자에게 문의해 주세요.';
  if (/fetch|network|connection|timeout/i.test(message)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.';
  return '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.';
}

attempt(async () => {
  await init();
  if (user) { location.href = 'index.html'; return; }
  let mode = 'login', submitting = false;
  const form = $('#auth-form');
  const clearMessages = () => {
    $('#auth-error').textContent = '';
    $('#auth-notice').hidden = true;
    [...form.elements].forEach(el => el.removeAttribute('aria-invalid'));
  };
  const fail = (message, field) => {
    $('#auth-error').textContent = message;
    if (field) { field.setAttribute('aria-invalid','true'); field.focus(); }
  };
  $$('[data-password]').forEach(button => button.onclick = () => {
    const input = form.elements[button.dataset.password];
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';

    button.setAttribute('aria-pressed',String(visible));
    button.setAttribute('aria-label', `${button.dataset.password === 'passwordConfirm' ? '비밀번호 확인' : '비밀번호'} ${visible ? '숨기기' : '표시'}`);
  });
  $$('[data-mode]').forEach(button => button.onclick = () => {
    if (submitting || mode === button.dataset.mode) return;
    mode = button.dataset.mode;
    $('.auth-panel').dataset.mode = mode;
    const signup = mode === 'signup';
    $$('[data-mode]').forEach(b => { b.classList.toggle('selected', b === button); b.setAttribute('aria-pressed', String(b === button)); });
    $('#nickname-label').hidden = !signup;
    form.elements.nickname.required = signup;
    $('#confirm-label').hidden = !signup;
    form.elements.passwordConfirm.required = signup;
    form.elements.passwordConfirm.disabled = !signup;
    form.elements.passwordConfirm.value = '';
    $('#password-rule').hidden = !signup;
    form.elements.password.autocomplete = signup ? 'new-password' : 'current-password';
    $$('[data-password]').forEach(b => { form.elements[b.dataset.password].type = 'password'; b.setAttribute('aria-pressed','false'); b.setAttribute('aria-label', `${b.dataset.password === 'passwordConfirm' ? '비밀번호 확인' : '비밀번호'} 표시`); });
    $('#auth-title').textContent = $('#auth-submit').textContent = signup ? '회원가입' : '로그인';
    $('#auth-description').textContent = signup ? '계정 정보를 입력해 가입해 주세요.' : '이메일과 비밀번호로 로그인해 주세요.';
    clearMessages();
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      form.getAnimations?.().forEach(animation => animation.cancel());
      form.animate?.([{opacity:.35, transform:'translateY(6px)'}, {opacity:1, transform:'translateY(0)'}], {duration:240, easing:'ease-out'});
    }
  });
  form.elements.passwordConfirm.disabled = true;
  form.onsubmit = async event => {
    event.preventDefault();
    if (submitting) return;
    clearMessages();
    const email = form.elements.email.value.trim(), password = form.elements.password.value, nickname = form.elements.nickname.value.trim();
    if (mode === 'signup' && !nickname) return fail('닉네임을 입력해 주세요.', form.elements.nickname);
    if (!email || form.elements.email.validity.typeMismatch) return fail('올바른 이메일 주소를 입력해 주세요.', form.elements.email);
    if (!password) return fail('비밀번호를 입력해 주세요.', form.elements.password);
    if (mode === 'signup') {
      if (password.length < 10 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return fail('비밀번호는 영문 대문자와 숫자를 포함한 10자 이상이어야 합니다.',form.elements.password);
      if (password !== form.elements.passwordConfirm.value) return fail('비밀번호가 일치하지 않습니다. 다시 확인해 주세요.', form.elements.passwordConfirm);
    }
    submitting = true;
    $$('[data-mode]').forEach(b => b.disabled = true);
    try {
      await busy(form, async () => {
        try {
          const r = mode === 'login' ? await db.auth.signInWithPassword({email,password}) : await db.auth.signUp({email,password,options:{data:{nickname}}});
          if (r.error) return fail(authErrorMessage(r.error));
          if (mode === 'signup' && Array.isArray(r.data.user?.identities) && r.data.user.identities.length === 0) return fail('이미 가입된 이메일입니다. 다른 이메일을 사용하거나 로그인해 주세요.', form.elements.email);
          if (r.data.session) location.href = 'index.html';
          else { $('#auth-notice').textContent = '가입 요청을 처리했습니다. 이메일 인증 안내가 도착했다면 받은 메일에서 인증을 완료해 주세요.'; $('#auth-notice').hidden = false; }
        } catch(error) { fail(authErrorMessage(error)); }
      });
    } finally { submitting = false; $$('[data-mode]').forEach(b => b.disabled = false); }
  };
});
