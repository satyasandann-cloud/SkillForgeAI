export function Statistics() {
  return `
  <section class="cta-sec" id="impact">
    <div class="wrap">
      <div class="cta-card rv-scale">
        <h2>Keep your practice organised.</h2>
        <p>Save your resume, track study goals and review interview scores in one account.</p>
        <div class="row">
          <button class="btn-primary btn-lg" id="cta-start">Create Free Account →</button>
          <button class="btn-outline" id="cta-login">I have an account</button>
        </div>
      </div>
    </div>
  </section>
  `;
}

export function statisticsEvents() {
  document.querySelector("#cta-start")?.addEventListener("click", () => {
    history.pushState({}, "", "/signup");
    window.dispatchEvent(new Event("popstate"));
  });
  document.querySelector("#cta-login")?.addEventListener("click", () => {
    history.pushState({}, "", "/login");
    window.dispatchEvent(new Event("popstate"));
  });
}
