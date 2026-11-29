import Link from "next/link";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-container">
        <div className="footer-brand">
          <Link href="/" className="footer-logo">
            Campus Events
          </Link>
          <p className="footer-tagline">
            Centralized university hub for discovering workshops, seminars, and
            student-led campus sessions.
          </p>
        </div>

        <nav className="footer-nav" aria-label="Footer navigation">
          <div className="footer-col">
            <h3 className="footer-heading">Explore</h3>
            <ul>
              <li>
                <Link href="/">Home</Link>
              </li>
              <li>
                <Link href="/events">All Events</Link>
              </li>
              <li>
                <Link href="/create-event">Create Event</Link>
              </li>
            </ul>
          </div>

          <div className="footer-col">
            <h3 className="footer-heading">Platform</h3>
            <ul>
              <li>
                <span>Role-Based Access Control</span>
              </li>
              <li>
                <span>Session Scheduling</span>
              </li>
              <li>
                <span>Organizer &amp; Admin Tools</span>
              </li>
            </ul>
          </div>
        </nav>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner">
          <p>&copy; {currentYear} Campus Events. All rights reserved.</p>
          <p className="footer-meta">Academic Event Management System</p>
        </div>
      </div>
    </footer>
  );
}