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
    const { action, ...body } = await req.json();

    if (action === "generate_plan") {
      return handleGeneratePlan(body);
    } else if (action === "recommendations") {
      return handleRecommendations(body);
    }

    return new Response(
      JSON.stringify({ error: "Invalid action. Use 'generate_plan' or 'recommendations'." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

interface PlanInput {
  subjects: string[];
  examDate?: string;
  hoursPerDay?: number;
  studyStyle?: string;
  currentLevel?: string;
}

function handleGeneratePlan(input: PlanInput): Response {
  const { subjects, examDate, hoursPerDay = 3, studyStyle = "balanced", currentLevel = "intermediate" } = input;

  if (!subjects || subjects.length === 0) {
    return new Response(
      JSON.stringify({ error: "At least one subject is required." }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const plan = generateStudyPlan(subjects, examDate, hoursPerDay, studyStyle, currentLevel);
  return new Response(JSON.stringify({ plan }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function generateStudyPlan(
  subjects: string[],
  examDate: string | undefined,
  hoursPerDay: number,
  studyStyle: string,
  currentLevel: string
) {
  const today = new Date();
  const exam = examDate ? new Date(examDate) : new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const daysUntilExam = Math.max(1, Math.ceil((exam.getTime() - today.getTime()) / (24 * 60 * 60 * 1000)));

  const totalHours = daysUntilExam * hoursPerDay;
  const hoursPerSubject = Math.floor(totalHours / subjects.length);

  const tasks: { title: string; subject: string; scheduled_date: string; estimated_minutes: number; priority: string; description: string }[] = [];

  const subjectTopics: Record<string, string[]> = {
    "Mathematics": ["Algebra & Equations", "Calculus & Limits", "Probability & Statistics", "Linear Algebra", "Geometry & Trigonometry", "Practice Problems & Mock Tests"],
    "Computer Science": ["Data Structures", "Algorithms & Complexity", "Object-Oriented Programming", "Database Systems", "Operating Systems", "Networks & Protocols", "Practice Coding Problems"],
    "Physics": ["Mechanics & Kinematics", "Electromagnetism", "Thermodynamics", "Waves & Optics", "Modern Physics", "Practice Problems"],
    "Chemistry": ["Atomic Structure & Bonding", "Chemical Reactions & Stoichiometry", "Organic Chemistry", "Thermodynamics & Kinetics", "Analytical Chemistry", "Practice Problems"],
    "Biology": ["Cell Biology", "Genetics & Evolution", "Human Physiology", "Plant Biology", "Ecology & Environment", "Practice Questions"],
    "English": ["Reading Comprehension", "Grammar & Syntax", "Essay Writing", "Vocabulary Building", "Literature Analysis", "Practice Tests"],
    "History": ["Ancient Civilizations", "Medieval Period", "Modern Era", "World Wars", "Post-War & Contemporary", "Practice Essays"],
    "Economics": ["Microeconomics", "Macroeconomics", "International Trade", "Public Finance", "Economic Policy", "Case Studies"],
  };

  const defaultTopics = ["Fundamentals & Key Concepts", "Core Theory & Principles", "Problem Solving Practice", "Advanced Topics", "Review & Revision", "Mock Tests"];

  const subjectRotation: string[] = [];
  const topicsPerSubject = Math.max(1, Math.ceil(6 / subjects.length));

  for (let day = 0; day < Math.min(daysUntilExam, 30); day++) {
    const date = new Date(today);
    date.setDate(date.getDate() + day);
    const dateStr = date.toISOString().split("T")[0];

    const subjectsForDay = studyStyle === "intensive"
      ? subjects.slice(0, Math.min(3, subjects.length))
      : studyStyle === "light"
      ? [subjects[day % subjects.length]]
      : subjects.slice(0, Math.min(2, subjects.length));

    const minutesPerSubject = Math.floor((hoursPerDay * 60) / subjectsForDay.length);

    for (let i = 0; i < subjectsForDay.length; i++) {
      const subject = subjectsForDay[i];
      const topics = subjectTopics[subject] || defaultTopics;
      const topicIndex = (day + i) % topics.length;
      const topic = topics[topicIndex];

      const isEarlyPhase = day < daysUntilExam * 0.6;
      const priority = isEarlyPhase ? (topicIndex < 2 ? "high" : "medium") : (topicIndex >= topics.length - 2 ? "high" : "medium");

      tasks.push({
        title: `${subject}: ${topic}`,
        subject,
        scheduled_date: dateStr,
        estimated_minutes: minutesPerSubject,
        priority,
        description: `Study ${topic} for ${subject}. Focus on understanding key concepts and solving practice problems. ${currentLevel === "beginner" ? "Start with basics and build up." : currentLevel === "advanced" ? "Focus on advanced problem-solving and edge cases." : "Balance theory with practice."}`,
      });
    }

    // Add review session every 7 days
    if ((day + 1) % 7 === 0 && day > 0) {
      tasks.push({
        title: `Weekly Review: ${subjectsForDay.join(", ")}`,
        subject: subjectsForDay[0],
        scheduled_date: dateStr,
        estimated_minutes: 45,
        priority: "medium",
        description: "Review all topics covered this week. Create summary notes and identify weak areas.",
      });
    }
  }

  // Add mock exams in final 20% of plan
  const mockExamStart = Math.floor(tasks.length * 0.8);
  for (let i = mockExamStart; i < tasks.length; i += 3) {
    if (i < tasks.length) {
      tasks[i].title = `Mock Test: ${tasks[i].subject}`;
      tasks[i].description = "Take a full-length mock test under exam conditions. Review mistakes thoroughly.";
      tasks[i].priority = "high";
    }
  }

  const goals = subjects.map((subject) => {
    const topics = subjectTopics[subject] || defaultTopics;
    return {
      title: `Master ${subject}`,
      description: `Complete all topics and practice problems for ${subject}. Target: ${hoursPerSubject} hours of focused study.`,
      target_date: exam.toISOString().split("T")[0],
      milestones: topics.map((topic) => ({ text: `Complete: ${topic}`, completed: false })),
    };
  });

  return {
    tasks,
    goals,
    summary: {
      total_days: Math.min(daysUntilExam, 30),
      total_tasks: tasks.length,
      total_hours: Math.round((tasks.reduce((sum, t) => sum + t.estimated_minutes, 0)) / 60),
      hours_per_day: hoursPerDay,
      subjects: subjects.length,
      study_style: studyStyle,
      exam_date: examDate || `${daysUntilExam} days from now`,
    },
    recommendations: generateRecommendations(subjects, daysUntilExam, hoursPerDay, currentLevel),
  };
}

function generateRecommendations(subjects: string[], daysUntilExam: number, hoursPerDay: number, level: string): string[] {
  const recs: string[] = [];

  if (hoursPerDay < 2) {
    recs.push("Consider increasing your daily study time to at least 2-3 hours for better retention.");
  } else if (hoursPerDay > 6) {
    recs.push("You're studying a lot! Make sure to take regular breaks to avoid burnout. Try the Pomodoro technique (25 min focus + 5 min break).");
  }

  if (daysUntilExam < 7) {
    recs.push("Exam is coming up soon! Focus on practice tests and reviewing weak areas rather than learning new topics.");
  } else if (daysUntilExam > 60) {
    recs.push("You have plenty of time. Build a strong foundation first, then gradually increase difficulty.");
  }

  if (subjects.length > 4) {
    recs.push(`You're studying ${subjects.length} subjects. Prioritize high-weight topics and rotate subjects to maintain engagement.`);
  }

  if (level === "beginner") {
    recs.push("Start with fundamentals and use spaced repetition to build your knowledge gradually.");
  } else if (level === "advanced") {
    recs.push("Focus on edge cases, optimization, and teaching concepts to others to deepen understanding.");
  }

  recs.push("Use active recall instead of passive re-reading — test yourself frequently.");
  recs.push("Sleep 7-8 hours per night. Memory consolidation happens during sleep.");
  recs.push("Form a study group or find a study partner for accountability and discussion.");

  return recs;
}

function handleRecommendations(body: { subjects?: string[]; completed_tasks?: number; pending_tasks?: number; study_minutes?: number; streak?: number }): Response {
  const { subjects = [], completed_tasks = 0, pending_tasks = 0, study_minutes = 0, streak = 0 } = body;

  const recs: string[] = [];

  if (pending_tasks > 10) {
    recs.push(`You have ${pending_tasks} pending tasks. Consider breaking large tasks into smaller, manageable chunks.`);
  }

  if (study_minutes < 300) {
    recs.push("Your study time this week is below average. Try to study at least 30 minutes daily to build a habit.");
  } else if (study_minutes > 1200) {
    recs.push("Excellent study time! Make sure you're taking breaks and not overworking yourself.");
  }

  if (streak === 0) {
    recs.push("Start a study streak today! Even 15 minutes counts and builds momentum.");
  } else if (streak < 7) {
    recs.push(`You're on a ${streak}-day streak! Keep going to reach the 7-day milestone.`);
  } else if (streak < 30) {
    recs.push(`Amazing ${streak}-day streak! You're building a solid habit. Aim for 30 days!`);
  } else {
    recs.push(`Incredible ${streak}-day streak! You're a dedicated learner. Consider mentoring others.`);
  }

  if (completed_tasks > 0) {
    const completionRate = completed_tasks / (completed_tasks + pending_tasks);
    if (completionRate > 0.8) {
      recs.push("Great task completion rate! Consider tackling more challenging topics.");
    } else if (completionRate < 0.3) {
      recs.push("Your completion rate is low. Try the Pomodoro technique to stay focused and complete more tasks.");
    }
  }

  recs.push("Review your notes regularly using spaced repetition for long-term retention.");
  recs.push("Stay hydrated and exercise — physical health directly impacts cognitive performance.");

  return new Response(JSON.stringify({ recommendations: recs }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
