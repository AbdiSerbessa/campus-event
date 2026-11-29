"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DEMO_ACTORS, type ActorProfile } from "@/types/event";
import { getActiveActor, setActiveActor } from "@/services/eventService";

const links = [
  { href: "/", label: "Home" },
  { href: "/events", label: "Events" },
  { href: "/create-event", label: "Create" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [actor, setActor] = useState<ActorProfile>(DEMO_ACTORS[0]);

  useEffect(() => {
    setActor(getActiveActor());
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  function handleRoleChange(userId: string) {
    const selected =
      DEMO_ACTORS.find((item) => item.userId === userId) ?? DEMO_ACTORS[0];
    setActiveActor(selected);
    setActor(selected);
    router.refresh();
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link href="/" className="brand">
          Campus Events
        </Link>
        <nav aria-label="Main navigation">
          <ul className="nav-links">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={isActive(link.href) ? "nav-link active" : "nav-link"}
                  aria-current={isActive(link.href) ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="role-switcher">
          <label htmlFor="active-actor-select">Acting as:</label>
          <select
            id="active-actor-select"
            value={actor.userId}
            onChange={(e) => handleRoleChange(e.target.value)}
          >
            {DEMO_ACTORS.map((item) => (
              <option key={item.userId} value={item.userId}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}