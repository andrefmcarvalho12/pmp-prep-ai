export default function Footer({ navigate }) {
  return (
    <footer className="site-footer">
      <div className="inner">
        <span className="copy">
          PMP&reg; is a registered mark of the Project Management Institute. This is an independent study tool.
        </span>
        <div className="links">
          <button onClick={() => navigate("about")}>Terms</button>
          <button onClick={() => navigate("about")}>Privacy</button>
          <button onClick={() => navigate("contact")}>Support</button>
        </div>
      </div>
    </footer>
  );
}
