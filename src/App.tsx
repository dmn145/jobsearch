import { useState } from "react";
import axios from "axios";
import "./App.css";

type Job = {
  id?: string;
  title: string;
  company: string;
  location?: string;
  employmentType?: string;
  postedAt?: string;
  source?: string;
  description: string;
  applyLink: string;
  match?: number;
};

export default function App() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState("frontend developer");
  const [location, setLocation] = useState("New Jersey");
  const [country, setCountry] = useState("us");
  const [datePosted, setDatePosted] = useState("all");
  const [employmentType, setEmploymentType] = useState("all");
  const [resumeText, setResumeText] = useState("");
  const [coverLetters, setCoverLetters] = useState<Record<string, string>>({});
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);

  const fetchJobs = async () => {
    try {
      const response = await axios.get("http://localhost:5000/jobs", {
        params: {
          query,
          location,
          country,
          date_posted: datePosted,
          employment_type: employmentType,
        },
      });

      setJobs(response.data.jobs || []);
    } catch (error) {
      console.error("Error fetching jobs:", error);
      alert("Could not fetch jobs. Make sure backend is running.");
    }
  };

  const handleResumeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => setResumeText(reader.result as string);
    reader.readAsText(file);
  };

  const calculateMatch = (resume: string, desc: string) => {
    if (!resume || !desc) return 0;

    const resumeWords = resume.toLowerCase().split(/\W+/);
    const descWords = desc.toLowerCase().split(/\W+/);

    let matchCount = 0;

    descWords.forEach((word) => {
      if (resumeWords.includes(word)) matchCount++;
    });

    return Math.min(100, Math.round((matchCount / descWords.length) * 100));
  };

  const sortedJobs = jobs
    .map((job) => ({
      ...job,
      match: calculateMatch(resumeText, job.description),
    }))
    .sort((a, b) => (b.match || 0) - (a.match || 0));

  const generateCoverLetter = async (job: Job) => {
    const jobKey = job.id ?? `${job.company}-${job.title}`;

    try {
      setGeneratingFor(jobKey);

      const response = await axios.post("http://localhost:5000/cover-letter", {
        resumeText,
        ui: {
          query,
          location,
          country,
          date_posted: datePosted,
          employment_type: employmentType,
        },
        job,
      });

      setCoverLetters((prev) => ({
        ...prev,
        [jobKey]: response.data.coverLetter,
      }));
    } catch (error) {
      console.error("Cover letter error:", error);
      alert("Could not generate cover letter.");
    } finally {
      setGeneratingFor(null);
    }
  };

  return (
    <div className="job-assistant">
      <h1>Job Search Assistant</h1>
      <p className="subtitle">
        Search jobs, upload a resume, calculate match scores, and generate cover letters.
      </p>

      <div className="job-assistant__form">
        <div>
          <label>Title *</label>
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>

        <div>
          <label>Location</label>
          <input value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>

        <div>
          <label>Country</label>
          <input value={country} onChange={(e) => setCountry(e.target.value)} />
        </div>

        <div>
          <label>Date Posted</label>
          <select value={datePosted} onChange={(e) => setDatePosted(e.target.value)}>
            <option value="all">Any time</option>
            <option value="today">Today</option>
            <option value="3days">Last 3 days</option>
            <option value="week">Last week</option>
            <option value="month">Last month</option>
          </select>
        </div>

        <div>
          <label>Employment Type</label>
          <select value={employmentType} onChange={(e) => setEmploymentType(e.target.value)}>
            <option value="all">All</option>
            <option value="FULLTIME">Full-time</option>
            <option value="PARTTIME">Part-time</option>
            <option value="CONTRACTOR">Contract</option>
            <option value="TEMPORARY">Temporary</option>
          </select>
        </div>

        <button onClick={fetchJobs}>Search Jobs</button>
      </div>

      <div className="resume-box">
        <label>Resume upload optional — use .txt file</label>
        <input type="file" accept=".txt" onChange={handleResumeUpload} />
      </div>

      <div className="results">
        {sortedJobs.map((job, index) => {
          const jobKey = job.id ?? `${job.company}-${job.title}`;

          return (
            <div className="job-card" key={`${jobKey}-${index}`}>
              <h2>{job.title}</h2>
              <p><strong>{job.company}</strong></p>
              <p>{job.location}</p>
              <p>{job.employmentType}</p>
              <p className="match">Match: {job.match}%</p>

              {job.applyLink ? (
                <a href={job.applyLink} target="_blank" rel="noreferrer">
                  Apply Here
                </a>
              ) : (
                <p>No apply link provided.</p>
              )}

              <details>
                <summary>Job Description</summary>
                <p>{job.description}</p>
              </details>

              <button onClick={() => generateCoverLetter(job)} disabled={generatingFor === jobKey}>
                {generatingFor === jobKey ? "Generating..." : "Generate Cover Letter"}
              </button>

              {coverLetters[jobKey] && (
                <details open className="cover-letter">
                  <summary>Cover Letter</summary>
                  <pre>{coverLetters[jobKey]}</pre>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}