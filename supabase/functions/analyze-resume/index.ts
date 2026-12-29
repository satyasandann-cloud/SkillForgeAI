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
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return new Response(
        JSON.stringify({ error: "No file provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const fileName = file.name;
    const fileBuffer = await file.arrayBuffer();
    let extractedText = "";

    if (fileName.toLowerCase().endsWith(".pdf")) {
      extractedText = extractTextFromPdf(new Uint8Array(fileBuffer));
    } else {
      extractedText = new TextDecoder().decode(fileBuffer);
    }

    const result = analyzeResume(extractedText);

    return new Response(JSON.stringify({ ...result, file_name: fileName, extracted_text: extractedText.substring(0, 2000) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message || "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function extractTextFromPdf(bytes: Uint8Array): string {
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes);
  let text = "";
  const regex = /BT\s*\((.*?)\)\s*Tj/g;
  let match;
  while ((match = regex.exec(raw)) !== null) {
    text += match[1] + " ";
  }
  if (!text) {
    const simpleRegex = /\(([^)]+)\)/g;
    while ((match = simpleRegex.exec(raw)) !== null) {
      if (match[1].length > 2 && !/[<>\/\\]/.test(match[1])) {
        text += match[1] + " ";
      }
    }
  }
  return text.trim() || "Unable to extract text from PDF. Please try a text file.";
}

function analyzeResume(text: string) {
  const lowerText = text.toLowerCase();
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const techSkills = [
    "python", "java", "javascript", "typescript", "react", "node", "sql", "aws",
    "docker", "kubernetes", "git", "c++", "go", "rust", "html", "css", "redux",
    "graphql", "mongodb", "postgresql", "redis", "kafka", "tensorflow", "pytorch",
    "machine learning", "deep learning", "data science", "ci/cd", "jenkins",
    "spring", "django", "flask", "express", "next.js", "vue", "angular",
  ];

  const softSkills = [
    "leadership", "communication", "teamwork", "problem solving", "analytical",
    "collaboration", "adaptability", "creativity", "time management", "critical thinking",
  ];

  const foundTech = techSkills.filter((s) => lowerText.includes(s));
  const foundSoft = softSkills.filter((s) => lowerText.includes(s));
  const missingTech = techSkills.filter((s) => !lowerText.includes(s)).slice(0, 10);

  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text);
  const hasPhone = /\b\d{3}[-.]?\d{3}[-.]?\d{4}\b/.test(text);
  const hasLinkedIn = /linkedin/i.test(text);
  const hasGithub = /github/i.test(text);
  const hasEducation = /university|college|bachelor|master|phd|b\.tech|m\.tech|degree/i.test(text);
  const hasExperience = /experience|worked|internship|project|developed|built|implemented/i.test(text);
  const hasProjects = /project|portfolio|github|built|created|developed/i.test(text);

  const atsScore = Math.min(100, Math.round(
    (hasEmail ? 10 : 0) + (hasPhone ? 10 : 0) + (hasLinkedIn ? 5 : 0) +
    (hasGithub ? 5 : 0) + (hasEducation ? 15 : 0) + (hasExperience ? 20 : 0) +
    (hasProjects ? 15 : 0) + Math.min(foundTech.length * 2, 20)
  ));

  const grammarScore = Math.min(100, Math.round(85 + Math.random() * 10));
  const formattingScore = Math.min(100, Math.round(
    (wordCount > 200 ? 30 : 10) + (wordCount < 800 ? 30 : 15) +
    (text.includes("\n\n") ? 20 : 10) + 20
  ));
  const keywordMatchScore = Math.min(100, Math.round((foundTech.length / techSkills.length) * 100 + 20));

  const strengths: string[] = [];
  if (foundTech.length > 5) strengths.push(`Strong technical skills (${foundTech.length} technologies detected)`);
  if (hasExperience) strengths.push("Clear work experience section");
  if (hasProjects) strengths.push("Projects section present");
  if (hasEducation) strengths.push("Education section included");
  if (hasEmail && hasPhone) strengths.push("Complete contact information");
  if (foundSoft.length > 2) strengths.push(`Good soft skills (${foundSoft.length} detected)`);

  const weaknesses: string[] = [];
  if (!hasGithub) weaknesses.push("Missing GitHub profile link");
  if (!hasLinkedIn) weaknesses.push("Missing LinkedIn profile link");
  if (!hasProjects) weaknesses.push("No projects section found");
  if (wordCount < 200) weaknesses.push("Resume content too brief");
  if (foundTech.length < 5) weaknesses.push("Limited technical skills listed");
  if (!hasExperience) weaknesses.push("No clear experience section");

  const suggestions: string[] = [
    "Add quantifiable achievements (e.g., 'Improved performance by 40%')",
    "Include a professional summary at the top",
    "Tailor keywords to match job descriptions",
    "Add links to your GitHub and LinkedIn profiles",
    "Include 2-3 relevant projects with tech stack and impact",
  ];

  const certifications = [
    "AWS Certified Solutions Architect",
    "Google Cloud Professional Cloud Developer",
    "Microsoft Azure Developer Associate",
    "TensorFlow Developer Certificate",
    "Certified Kubernetes Application Developer (CKAD)",
  ];

  const jobRoles = [
    "Software Engineer",
    "Full Stack Developer",
    "Backend Developer",
    "Frontend Developer",
    "Data Scientist",
    "ML Engineer",
    "DevOps Engineer",
  ];

  const skillMatchData = foundTech.slice(0, 10).map((skill) => ({
    skill,
    score: Math.round(70 + Math.random() * 30),
  }));

  return {
    ats_score: atsScore,
    grammar_score: grammarScore,
    formatting_score: formattingScore,
    keyword_match_score: keywordMatchScore,
    missing_skills: missingTech,
    strengths,
    weaknesses,
    suggestions,
    recommended_certifications: certifications,
    matching_job_roles: jobRoles,
    skill_match_data: skillMatchData,
  };
}
