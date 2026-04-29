(async () => {
  const containers = document.querySelectorAll('[id^="form-builder-"]');

  containers.forEach(async (container) => {
    const blockId = container.dataset.blockId;
    const handle = container.dataset.handle;

    if (!handle) {
      container.innerHTML = '<p class="fb-empty">Please select a form.</p>';
      return;
    }

    let form;
    try {
      const res = await fetch(`/apps/forms?handle=${handle}`);
      form = await res.json();
    } catch {
      container.innerHTML = '<p class="fb-error">Failed to load form.</p>';
      return;
    }

    if (!form || !form.fields) {
      container.innerHTML = '<p class="fb-empty">Form not found.</p>';
      return;
    }

    let html = `
      <div class="fb-card">
        <div class="fb-header">
          <h2 class="fb-title">${form.title}</h2>
          <p class="fb-subtitle">Fill in your details below</p>
        </div>
        <form id="fb-form-${blockId}" novalidate class="fb-form">
    `;

    form.fields.forEach((field, i) => {
      html += `<div class="fb-field" style="--i:${i}">`;
      html += `<label class="fb-label" for="fb-${field.name}-${blockId}">${field.label}</label>`;

      if (["text", "email"].includes(field.type)) {
        html += `<input class="fb-input" type="${field.type}" id="fb-${field.name}-${blockId}" name="${field.name}" placeholder=" " />`;
      } else if (field.type === "textarea") {
        html += `<textarea class="fb-input fb-textarea" id="fb-${field.name}-${blockId}" name="${field.name}" placeholder=" "></textarea>`;
      } else if (field.type === "radio") {
        html += `<div class="fb-options">`;
        field.options?.forEach(opt => {
          html += `
            <label class="fb-option">
              <input type="radio" name="${field.name}" value="${opt}" />
              <span class="fb-option-mark"></span>
              <span>${opt}</span>
            </label>`;
        });
        html += `</div>`;
      } else if (field.type === "checkbox") {
        html += `<div class="fb-options">`;
        field.options?.forEach(opt => {
          html += `
            <label class="fb-option">
              <input type="checkbox" name="${field.name}" value="${opt}" />
              <span class="fb-option-mark fb-option-mark--checkbox"></span>
              <span>${opt}</span>
            </label>`;
        });
        html += `</div>`;
      }

      html += `</div>`;
    });

    html += `
          <button type="submit" class="fb-submit">
            <span class="fb-submit-text">Submit</span>
            <span class="fb-submit-icon">→</span>
          </button>
        </form>
        <div class="fb-msg" id="fb-msg-${blockId}"></div>
        <div class="fb-success" id="fb-success-${blockId}" style="display:none">
          <div class="fb-success-icon">✓</div>
          <h3>Thank you!</h3>
          <p>Your response has been received.</p>
        </div>
      </div>
    `;

    container.innerHTML = html;

    // Animate fields in
    container.querySelectorAll('.fb-field').forEach((el, i) => {
      setTimeout(() => el.classList.add('fb-field--visible'), 100 + i * 60);
    });

    // Submit handler
    document.getElementById(`fb-form-${blockId}`).addEventListener('submit', async (e) => {
      e.preventDefault();

      const btn = e.target.querySelector('.fb-submit');
      const msgEl = document.getElementById(`fb-msg-${blockId}`);
      const successEl = document.getElementById(`fb-success-${blockId}`);

      const formData = new FormData(e.target);
      const fields = {};
      formData.forEach((value, key) => { fields[key] = value; });

      btn.classList.add('fb-submit--loading');
      btn.querySelector('.fb-submit-text').textContent = 'Sending…';
      msgEl.className = 'fb-msg';
      msgEl.textContent = '';

      try {
        const submitRes = await fetch('/apps/forms/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ form_handle: handle, fields })
        });

        const result = await submitRes.json();

        if (result.success) {
          e.target.style.display = 'none';
          successEl.style.display = 'flex';
        } else {
          msgEl.className = 'fb-msg fb-msg--error';
          msgEl.textContent = 'Submission failed. Please try again.';
          btn.classList.remove('fb-submit--loading');
          btn.querySelector('.fb-submit-text').textContent = 'Submit';
        }
      } catch (err) {
        msgEl.className = 'fb-msg fb-msg--error';
        msgEl.textContent = 'An error occurred. Please try again.';
        btn.classList.remove('fb-submit--loading');
        btn.querySelector('.fb-submit-text').textContent = 'Submit';
      }
    });
  });
})();