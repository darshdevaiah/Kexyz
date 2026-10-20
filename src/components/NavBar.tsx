"use client";
import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const navLinks = [
  { name: "Sound Packs", href: "/#sound-packs" },
  { name: "Playground", href: "/#playground" },
  { name: "Custom Sounds", href: "/#custom-sounds" },
];

export default function NavBar() {
  const [open, setOpen] = useState(false);

  return (
    <header
      style={{
        position: "sticky",
        top: 0,
        zIndex: 50,
        background: "rgba(9,11,10,0.85)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        borderBottom: "1px solid rgba(182,243,107,0.12)",
      }}
    >
      <div className="container-xl">
        <nav
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: "68px",
          }}
        >
          {/* Wordmark */}
          <Link
            href="/"
            style={{ textDecoration: "none" }}
            onClick={() => setOpen(false)}
          >
            <span
              style={{
                fontSize: "22px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#F5F7F4",
              }}
            >
              Ke
              <span style={{ color: "#B6F36B" }}>xyz</span>
            </span>
          </Link>

          {/* Desktop links */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
            className="nav-desktop"
          >
            {navLinks.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                style={{
                  color: "#A2AAA4",
                  fontSize: "14px",
                  fontWeight: 500,
                  padding: "8px 14px",
                  borderRadius: "8px",
                  textDecoration: "none",
                  transition: "color 0.15s, background 0.15s",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLAnchorElement).style.color = "#F5F7F4";
                  (e.currentTarget as HTMLAnchorElement).style.background = "rgba(182,243,107,0.08)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLAnchorElement).style.color = "#A2AAA4";
                  (e.currentTarget as HTMLAnchorElement).style.background = "transparent";
                }}
              >
                {item.name}
              </Link>
            ))}
          </div>

          {/* Mobile hamburger */}
          <button
            aria-label="Toggle menu"
            onClick={() => setOpen(!open)}
            style={{
              background: "none",
              border: "none",
              color: "#F5F7F4",
              cursor: "pointer",
              padding: "8px",
              display: "none",
            }}
            className="nav-mobile-btn"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>
      </div>

      {/* Mobile menu */}
      {open && (
        <div
          style={{
            background: "#0e1210",
            borderTop: "1px solid rgba(182,243,107,0.12)",
            padding: "16px 24px 24px",
          }}
          className="nav-mobile-menu"
        >
          {navLinks.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                color: "#A2AAA4",
                fontSize: "16px",
                fontWeight: 500,
                padding: "12px 0",
                borderBottom: "1px solid rgba(41,49,43,0.5)",
                textDecoration: "none",
              }}
            >
              {item.name}
            </Link>
          ))}
        </div>
      )}

      <style>{`
        @media (max-width: 768px) {
          .nav-desktop { display: none !important; }
          .nav-mobile-btn { display: flex !important; }
        }
        @media (min-width: 769px) {
          .nav-mobile-menu { display: none !important; }
        }
      `}</style>
    </header>
  );
}
