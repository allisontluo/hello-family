(() => {
  const examples = [
    {
      question: "A text says it’s from your bank and asks for a sign-in code. What should you do?",
      choices: ["Reply with the code", "Call the number on your bank card"],
      answer: 1,
      tip: "Keep the code private. Contact your bank using a number you already trust.",
    },
    {
      question: "A caller says a grandchild is in trouble and asks for gift cards. What should you do?",
      choices: ["Call your grandchild or another relative", "Buy the gift cards right away"],
      answer: 0,
      tip: "Pause and check the story with family. A demand for gift cards is a warning sign.",
    },
    {
      question: "An unexpected text says a package is held and asks you to tap a link. What should you do?",
      choices: ["Tap the link to check", "Check the store’s app or website yourself"],
      answer: 1,
      tip: "Open the app or website you already use to check for the package.",
    },
  ];
  const byId = (id) => document.getElementById(id);
  const panel = byId("scam-practice");
  const count = byId("scam-count");
  const question = byId("scam-question");
  const feedback = byId("scam-feedback");
  const next = byId("scam-next");
  const choices = [...byId("scam-choices").querySelectorAll("button")];
  let step = 0;

  function show() {
    const example = examples[step];
    count.textContent = `Example ${step + 1} of ${examples.length}`;
    question.textContent = example.question;
    for (const [index, button] of choices.entries()) button.textContent = example.choices[index];
    feedback.textContent = "";
    next.hidden = true;
  }

  for (const [index, button] of choices.entries()) {
    button.addEventListener("click", () => {
      const example = examples[step];
      const correct = index === example.answer;
      feedback.textContent = `${correct ? "That’s the safer choice." : "Try the safer choice."} ${example.tip}`;
      next.hidden = !correct;
      if (correct) {
        next.textContent = step === examples.length - 1 ? "Practice again" : "Next example";
      }
    });
  }
  next.addEventListener("click", () => {
    step = (step + 1) % examples.length;
    show();
    question.focus();
  });
  show();
  panel.hidden = false;
})();
