/* Progressive enhancement: native secure submission remains available without JS. */
(() => {
  const form = document.querySelector('#contact-form');
  if (!form || !window.fetch || !window.AbortController) return;
  const fields = [...form.querySelectorAll('.form-field input, .form-field textarea')];
  const group = form.querySelector('fieldset');
  const send = document.querySelector('#contact-send');
  const feedback = document.querySelector('#contact-feedback');
  const progress = document.querySelector('#contact-progress');
  const success = document.querySelector('#contact-success');
  const help = document.querySelector('#contact-form-help');
  const emailDraft = document.querySelector('#contact-email-draft');
  const gmailDraft = document.querySelector('#contact-gmail-draft');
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
    form.setAttribute('aria-busy', String(value));
    send.textContent = value ? 'Sending…' : 'Send message';
  }

  fields.forEach(field => field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') validate(field);
    updateEmailDraft();
  }));

  function updateEmailDraft() {
    const values = Object.fromEntries(fields.map(field => [field.name, field.value.trim()]));
    const subject = values.subject ? `Portfolio enquiry: ${values.subject.replace(/[\r\n]/g, ' ')}` : 'New portfolio enquiry';
    const body = `Name: ${values.name}\r\nEmail: ${values.email}\r\n\r\n${values.message}`;
    // Older cached pages may not have these optional links yet.
    if (emailDraft) emailDraft.href = `mailto:chungshukai8@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    if (gmailDraft) gmailDraft.href = `https://mail.google.com/mail/?view=cm&fs=1&to=chungshukai8%40gmail.com&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  function showFailure(message) {
    feedback.textContent = `${message} Your message is still here. You can open an email draft below and send it from your email account.`;
    feedback.hidden = false;
    if (gmailDraft) gmailDraft.hidden = false;
    updateEmailDraft();
  }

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
    event.preventDefault();
    feedback.hidden = true;
    const payload = new URLSearchParams(new FormData(form));
    fields.forEach(field => payload.set(field.name, field.value.trim()));
    payload.set('_subject', payload.get('subject')
      ? `Portfolio enquiry: ${payload.get('subject').replace(/[\r\n]/g, ' ')}` : 'New portfolio enquiry');
    const controller = new AbortController();
    // Delivery can complete before the service returns its confirmation.
    const timeout = setTimeout(() => controller.abort(), 45000);
    setBusy(true);
    progress.textContent = 'Sending your message…';
    let response;
    let result;
    try {
      const endpoint = new URL(form.action);
      endpoint.pathname = `/ajax${endpoint.pathname}`;
      response = await fetch(endpoint.href, {
        // A standard encoded form avoids an unnecessary cross-origin preflight.
        method: 'POST', headers: { Accept: 'application/json' },
        body: payload, signal: controller.signal
      });
      result = await response.json();
    } catch (error) {
      showFailure(error.name === 'AbortError'
        ? 'Your message may already have been sent, but FormSubmit took too long to confirm it. Avoid resending if you already received confirmation.'
        : 'Your message may already have been sent, but we could not read FormSubmit’s confirmation. Avoid resending if you already received confirmation.');
      return;
    } finally {
      clearTimeout(timeout);
      setBusy(false);
      progress.textContent = '';
    }
    // Keep rendering outside the request catch: UI errors are not delivery errors.
    const providerMessage = typeof result?.message === 'string' ? result.message.slice(0, 500) : '';
    if (/activat|confirm.*email|verify.*email/i.test(providerMessage)) {
      showFailure('This contact form needs email activation by the site owner before delivery can be confirmed. Please email me directly for now.');
      return;
    }
    if (!response.ok || ![true, 'true'].includes(result?.success)) {
      showFailure(providerMessage ? `FormSubmit reported: ${providerMessage}` : 'FormSubmit did not accept your message.');
      return;
    }
    form.reset();
    updateEmailDraft();
    form.hidden = true;
    help.hidden = true;
    success.hidden = false;
    success.focus();
  });

  document.querySelector('#contact-new-message').addEventListener('click', () => {
    success.hidden = true;
    form.hidden = false;
    help.hidden = false;
    feedback.hidden = true;
    if (gmailDraft) gmailDraft.hidden = true;
    fields[0].focus();
  });
  window.addEventListener('pageshow', event => {
    // Recover after returning from the provider or the browser's back/forward cache.
    setBusy(false);
    progress.textContent = '';
    if (event.persisted) {
      feedback.hidden = true;
      progress.textContent = 'Welcome back. If you already sent your message, check for confirmation before sending again.';
    }
    updateEmailDraft();
  });
  updateEmailDraft();
})();
