import "dotenv/config";
import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = "jsearch.p.rapidapi.com";

function buildJSearchQuery({ query, location }) {
  const q = (query ?? "").toString().trim();
  const loc = (location ?? "").toString().trim();

  if (!q && !loc) return "";
  if (q && !loc) return q;
  if (!q && loc) return `jobs in ${loc}`;

  return `${q} jobs in ${loc}`;
}

app.get("/jobs", async (req, res) => {
  try {
    if (!RAPIDAPI_KEY) {
      return res.status(500).json({
        error: "Missing RAPIDAPI_KEY on server",
      });
    }

    const {
      query,
      location,
      page = "1",
      num_pages = "1",
      country = "us",
      date_posted = "all",
    } = req.query;

    const builtQuery = buildJSearchQuery({ query, location });

    if (!builtQuery) {
      return res.status(400).json({
        error: "Please provide query and/or location",
      });
    }

    const response = await axios.get(`https://${RAPIDAPI_HOST}/search`, {
      params: {
        query: builtQuery,
        page,
        num_pages,
        country,
        date_posted,
      },
      headers: {
        "Content-Type": "application/json",
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": RAPIDAPI_KEY,
      },
    });

    const rawJobs = response?.data?.data ?? [];

    const jobs = rawJobs.map((job) => ({
      id: job.job_id ?? job.job_apply_link ?? `${job.employer_name}-${job.job_title}`,
      title: job.job_title ?? "",
      company: job.employer_name ?? "",
      location:
        [job.job_city, job.job_state, job.job_country]
          .filter(Boolean)
          .join(", ") || job.job_location || "",
      employmentType: job.job_employment_type ?? "",
      postedAt: job.job_posted_at_datetime_utc ?? "",
      description: job.job_description ?? "",
      applyLink: job.job_apply_link ?? job.job_google_link ?? "",
      source: job.job_publisher ?? "",
    }));

    res.json({
      query: builtQuery,
      jobs,
    });
  } catch (error) {
    console.error("JSearch request failed:", error.response?.data || error.message);

    res.status(500).json({
      error: "Failed to fetch jobs",
      upstream: error.response?.data || error.message,
    });
  }
});

app.post("/cover-letter", async (req, res) => {
  const { resumeText, job, ui } = req.body;

  if (!job) {
    return res.status(400).json({
      error: "Missing job details",
    });
  }

  const coverLetter = `
Dear Hiring Manager,

I am excited to apply for the ${job.title} position at ${job.company}.

Based on the job description, this role appears to be a strong match for my background and interests. I am especially interested in this opportunity because it aligns with my search for ${ui?.query || "a relevant role"} in ${ui?.location || "the selected location"}.

${resumeText ? "My resume highlights experience and skills that connect well with the responsibilities listed in this position." : "I would welcome the opportunity to discuss how my skills and background align with this role."}

I am confident that my ability to learn quickly, communicate clearly, and contribute to team goals would allow me to add value in this position.

Thank you for your time and consideration.

Sincerely,
Your Name
`;

  res.json({
    coverLetter,
  });
});

app.listen(5000, () => {
  console.log("Server running on port 5000");
});