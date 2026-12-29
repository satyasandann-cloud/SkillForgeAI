import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const action = body.action;

    if (action === "questions") {
      return handleQuestions(body);
    } else if (action === "score") {
      return handleScore(body);
    }

    return new Response(
      JSON.stringify({ error: "Invalid action. Use 'questions' or 'score'." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function handleQuestions(req: any): Response {
  const { interview_type, company, role, difficulty } = req;
  const questions = generateQuestions(interview_type, company, role, difficulty);

  return new Response(JSON.stringify({ questions }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateQuestions(type: string, company: string, role: string, difficulty: string): string[] {
  const companyRef = company || "the company";
  const roleRef = role || "this role";

  const questionBank: Record<string, string[]> = {
    hr: [
      `Tell me about yourself and why you're interested in the ${roleRef} role at ${companyRef}.`,
      `Why do you want to work at ${companyRef} specifically?`,
      `Where do you see yourself in 5 years?`,
      `What are your greatest strengths and how do they align with this role?`,
      `What is your biggest weakness and how are you working to improve it?`,
      `Describe a time you faced a conflict at work or in a team. How did you handle it?`,
      `What are your salary expectations?`,
      `Do you have any questions for us about the role or ${companyRef}?`,
    ],
    technical: [
      `Explain the difference between an array and a linked list. When would you use each?`,
      `What is the time complexity of binary search? Walk me through how it works.`,
      `How would you design a URL shortener like bit.ly? What data structures would you use?`,
      `Explain the difference between SQL and NoSQL databases. When would you choose one over the other?`,
      `What is the difference between processes and threads? How do they communicate?`,
      `How does garbage collection work in languages like Java or Python?`,
      `Explain how a hash table works and how it handles collisions.`,
      `What is the difference between TCP and UDP? When would you use each?`,
      `How would you find the kth largest element in an unsorted array?`,
      `Explain the concept of Big-O notation. Why is it important?`,
    ],
    behavioral: [
      `Tell me about a time you had to learn a new technology quickly. How did you approach it?`,
      `Describe a situation where you had to work under a tight deadline. How did you manage it?`,
      `Tell me about a time you failed at something. What did you learn from it?`,
      `Describe a time when you had a disagreement with a teammate. How did you resolve it?`,
      `Tell me about a time you went above and beyond what was expected of you.`,
      `Describe a situation where you had to adapt to a significant change at work or school.`,
      `Tell me about a time you received critical feedback. How did you respond?`,
      `Describe a project you're most proud of. What was your role and what impact did it have?`,
    ],
    system_design: [
      `Design a chat application like WhatsApp. How would you handle real-time messaging at scale?`,
      `How would you design Twitter's timeline feature? Walk me through the architecture.`,
      `Design a ride-sharing app like Uber. What components would you need?`,
      `How would you design a distributed cache system? What trade-offs would you consider?`,
      `Design a video streaming platform like YouTube. How would you handle video storage and delivery?`,
      `How would you design a rate limiter for an API? What algorithms would you use?`,
      `Design a URL shortener that handles 100 million URLs with high read throughput.`,
      `How would you design a notification system that supports multiple channels?`,
    ],
  };

  const pool = questionBank[type] || questionBank.technical;
  const count = difficulty === "easy" ? 5 : difficulty === "hard" ? 8 : 6;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

function handleScore(req: any): Response {
  const { answers, interview_type, difficulty } = req;

  if (!answers || !Array.isArray(answers) || answers.length === 0) {
    return new Response(
      JSON.stringify({ error: "No answers provided for scoring." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const result = heuristicScore(answers, interview_type, difficulty);
  return new Response(JSON.stringify(result), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function heuristicScore(
  answers: { question: string; answer: string; duration_seconds: number }[],
  interviewType: string,
  difficulty: string
) {
  const perQuestion: { score: number; feedback: string }[] = [];
  let totalScore = 0;
  let totalWords = 0;
  let totalSentences = 0;
  let answeredCount = 0;

  answers.forEach((a, i) => {
    const answer = a.answer.trim();
    const words = answer.split(/\s+/).filter(Boolean);
    const sentences = answer.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const wordCount = words.length;
    totalWords += wordCount;
    totalSentences += Math.max(sentences.length, 1);

    if (wordCount < 5) {
      perQuestion.push({
        score: 20,
        feedback: "Answer too brief. Provide more detail and examples.",
      });
      totalScore += 20;
      return;
    }

    let score = 50;

    if (wordCount >= 50 && wordCount <= 200) score += 15;
    else if (wordCount > 200 && wordCount <= 300) score += 10;
    else if (wordCount < 20) score -= 10;

    const lower = answer.toLowerCase();
    const techKeywords = ["because", "therefore", "however", "for example", "specifically", "result", "implemented", "optimized", "designed", "built", "achieved"];
    const keywordCount = techKeywords.filter((k) => lower.includes(k)).length;
    score += Math.min(keywordCount * 3, 15);

    if (interviewType === "behavioral" || interviewType === "hr") {
      const starIndicators = ["situation", "task", "action", "result", "i led", "i decided", "i learned", "team"];
      const starCount = starIndicators.filter((k) => lower.includes(k)).length;
      score += Math.min(starCount * 4, 15);
    }

    if (interviewType === "technical" || interviewType === "system_design") {
      const techTerms = ["complexity", "algorithm", "data structure", "scalable", "trade-off", "architecture", "database", "cache", "api", "system"];
      const techCount = techTerms.filter((k) => lower.includes(k)).length;
      score += Math.min(techCount * 3, 15);
    }

    if (a.duration_seconds > 0 && a.duration_seconds < 300) score += 5;
    if (a.duration_seconds > 600) score -= 5;

    score = Math.max(0, Math.min(100, score));
    totalScore += score;
    answeredCount++;

    const feedbackOptions = [
      "Good structure. Consider adding more specific examples.",
      "Solid answer. Try to quantify your impact with metrics.",
      "Clear explanation. Adding more technical depth would help.",
      "Well-articulated. Consider addressing follow-up questions.",
      "Good response. Practice delivering this more concisely.",
    ];
    perQuestion.push({ score, feedback: feedbackOptions[i % feedbackOptions.length] });
  });

  const avgScore = answeredCount > 0 ? Math.round(totalScore / answeredCount) : 0;
  const avgWords = answeredCount > 0 ? totalWords / answeredCount : 0;
  const avgSentLen = totalSentences > 0 ? totalWords / totalSentences : 0;

  const communicationScore = Math.min(100, Math.round(
    Math.min(avgWords / 80, 1) * 40 + (avgSentLen > 5 && avgSentLen < 25 ? 30 : 15) + (answeredCount / answers.length) * 30
  ));

  const confidenceScore = Math.min(100, Math.round(
    avgScore * 0.5 + (avgWords > 40 ? 25 : 10) + (answeredCount / answers.length) * 25
  ));

  const technicalScore = interviewType === "technical" || interviewType === "system_design"
    ? Math.min(100, Math.round(avgScore * 0.7 + (avgWords > 60 ? 15 : 5) + 15))
    : Math.min(100, Math.round(avgScore * 0.5 + 30));

  const grammarScore = Math.min(100, Math.round(
    85 + (avgSentLen > 5 && avgSentLen < 25 ? 10 : 0) + Math.round(Math.random() * 5)
  ));

  const difficultyMult = difficulty === "easy" ? 0.95 : difficulty === "hard" ? 1.05 : 1;
  const overallScore = Math.min(100, Math.round(
    (avgScore * 0.3 + confidenceScore * 0.2 + communicationScore * 0.2 + technicalScore * 0.2 + grammarScore * 0.1) * difficultyMult
  ));

  const radarData = [
    { axis: "Confidence", value: confidenceScore },
    { axis: "Communication", value: communicationScore },
    { axis: "Technical", value: technicalScore },
    { axis: "Grammar", value: grammarScore },
    { axis: "Clarity", value: Math.min(100, Math.round(communicationScore * 0.7 + 30)) },
    { axis: "Relevance", value: Math.min(100, Math.round(avgScore * 0.8 + 20)) },
  ];

  const feedbackText = overallScore >= 80
    ? "Excellent performance! Your answers were well-structured and demonstrated strong understanding."
    : overallScore >= 60
    ? "Good effort! Your answers showed solid understanding but could benefit from more specific examples."
    : "You're on the right track. Focus on providing more detailed answers with concrete examples.";

  return {
    overall_score: overallScore,
    confidence_score: confidenceScore,
    communication_score: communicationScore,
    technical_score: technicalScore,
    grammar_score: grammarScore,
    radar_data: radarData,
    feedback: feedbackText,
    per_question: perQuestion,
  };
}
