export default function About() {
  return (
    <div className="view">
      <div className="container">
        <div className="card textcard">
          <h2>About PMP Prep AI</h2>
          <p>
            PMP Prep AI helps you prepare for the Project Management Professional (PMP)&reg;
            certification administered by the Project Management Institute (PMI). The real exam has
            180 multiple-choice questions and runs 230 minutes, with two 10-minute breaks. That
            works out to roughly 1 minute 17 seconds per question — so the 1:30-per-question pace
            here keeps you honest while you learn.
          </p>
          <p>
            Practice questions are original study questions written in the style of the exam,
            covering the process groups (Initiating, Planning, Executing, Monitoring &amp;
            Controlling, Closing) and the knowledge areas from integration to stakeholder
            management. They are not actual exam questions — PMI exam content is confidential and
            copyrighted.
          </p>
          <h3>Adding your own questions</h3>
          <p>
            Click <b>Import Questions (JSON)</b> on the Start Test page and choose a file in this
            format (use <b>Download JSON Template</b> for a starter file). Imported questions are
            saved in your browser and merged into every test:
          </p>
          <pre>{`[
  {
    "question": "Your question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": 1,
    "explanation": "Why option B (index 1) is correct.",
    "knowledgeArea": "Risk",
    "processGroup": "Planning"
  }
]`}</pre>
          <p>
            <code>answer</code> is the zero-based index of the correct option.{" "}
            <code>explanation</code>, <code>knowledgeArea</code>, and <code>processGroup</code> are
            optional.
          </p>
        </div>
      </div>
    </div>
  );
}
