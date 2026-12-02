/* Progressive enhancement: native secure submission remains available without JS. */
(() => {
  const form = document.querySelector('#contact-form');
  if (!form || !window.fetch || !window.AbortController) return;
  const fields = [...form.querySelectorAll('.form-field input, .form-field textarea')];
  const group = form.querySelector('fieldset');
  const send = document.querySelector('#contact-send');
  const secure = document.querySelector('#contact-secure');
  const feedback = document.querySelector('#contact-feedback');
  const progress = document.querySelector('#contact-progress');
  const success = document.querySelector('#contact-success');
  const help = document.querySelector('#contact-form-help');
  let busy = false;
  form.noValidate = true;

  function validate(field) {
    const error = document.querySelector(`#${field.id}-error`);
    let message = '';
    if (field.required && !field.value.trim()) message = `Please enter your ${field.name}.`;
    else if (field.type === 'email' && field.validity.typeMismatch) message = 'Enter a valid email address, such as name@example.com.';
    else if (field.validity.tooLong) message = `Use ${field.maxLength} characters or fewer.`;
    error.textContent = message;
    error.hidden = !message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    return !message;
  }

  function setBusy(value) {
    busy = value;
    group.disabled = value;
    send.disabled = value;
    secure.disabled = value;
    form.setAttribute('aria-busy', String(value));
    send.textContent = value ? 'Sending…' : 'Send message';
  }

  fields.forEach(field => field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') validate(field);
  }));

  form.addEventListener('submit', async event => {
    if (busy) { event.preventDefault(); return; }
    const invalid = fields.filter(field => !validate(field));
    if (invalid.length) {
      event.preventDefault();
      feedback.textContent = 'Please check the highlighted fields.';
      feedback.hidden = false;
      invalid[0].focus();
      return;
    }
    if (event.submitter === secure) {
      // Preserve the provider's normal spam check for the native fallback.
      // Do not disable the fieldset: disabled fields are omitted from a native POST.
      progress.textContent = 'Opening the secure form. Complete its spam check to finish sending.';
      return;
    }
    event.preventDefault();
    feedback.hidden = true;
    const payload = Object.fromEntries(new FormData(form));
    fields.forEach(field => { payload[field.name] = field.value.trim(); });
    payload._subject = payload.subject
      ? `Portfolio enquiry: ${payload.subject.replace(/[\r\n]/g, ' ')}` : 'New portfolio enquiry';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    progress.textContent = 'Sending your message…';
    try {
      const response = await fetch('https://formsubmit.co/ajax/chungshukai8@gmail.com', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload), signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || ![true, 'true'].includes(result.success)) throw new Error('Submission not confirmed');
      form.reset();
      form.hidden = true;
      help.hidden = true;
      success.hidden = false;
      success.focus();
    } catch {
      feedback.textContent = "We couldn't confirm your submission. Your message is still here. Try again, use the secure form, or email me directly below.";
      feedback.hidden = false;
      secure.hidden = false;
    } finally {
      clearTimeout(timeout);
      setBusy(false);
      progress.textContent = '';
    }
  });

  document.querySelector('#contact-new-message').addEventListener('click', () => {
    success.hidden = true;
    form.hidden = false;
    help.hidden = false;
    feedback.hidden = true;
    secure.hidden = true;
    fields[0].focus();
  });
  window.addEventListener('pageshow', () => {
    // Recover after returning from the provider or the browser's back/forward cache.
    setBusy(false);
    progress.textContent = '';
  });
})();
