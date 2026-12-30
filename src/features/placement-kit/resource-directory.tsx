"use client";

import { useState } from "react";
import styles from "./placement-kit.module.css";

type Category = {
  category: string;
  resources: { name: string; url: string; description: string }[];
};

const categoryStyles: Record<string, [string, string]> = {
  "College starter kit": ["Getting started", "✦"],
  "Coding, DSA & timed tests": ["Coding & DSA", "</>"],
  "Aptitude, SQL & CS fundamentals": ["Aptitude & SQL", "∑"],
  "Role skills & developer tools": ["Developer tools", "⌘"],
  "Channels & communication": ["Communication", "●"],
  "Projects, portfolios & GitHub repos": ["Projects & portfolios", "◈"],
  "Hackathons, clubs & open source": ["Hackathons & clubs", "⚑"],
  "Resume, cover letters & applications": ["Resumes & applications", "≡"],
  "Internships, jobs & company research": ["Internships & jobs", "▣"],
  "Interviews, mocks & compensation": ["Interview prep", "◉"],
  "Certifications & student learning": ["Certifications", "◇"],
  "Trackers, events & networking": ["Events & networking", "◎"],
  "Reference books, company research & offers": ["Books & offers", "▤"],
};

export function ResourceDirectory({ categories }: { categories: Category[] }) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const total = categories.reduce((count, group) => count + group.resources.length, 0);
  const groups = categories.map((group) => {
    const [label, icon] = categoryStyles[group.category] ?? [group.category, "•"];
    return { ...group, label, icon };
  });
  const matches = groups
    .filter(({ category }) => !selectedCategory || category === selectedCategory)
    .map((group) => ({
      ...group,
      resources: group.resources.filter(({ name, description, url }) => {
        const text = [name, description, group.category, group.label, url].join(" ").toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter(({ resources }) => resources.length > 0);
  const count = matches.reduce((sum, group) => sum + group.resources.length, 0);

  function clearFilters() {
    setQuery("");
    setSelectedCategory("");
  }

  return <>
    <section className={styles.hero}>
      <div className={styles.heroContent}>
        <h1 id="placement-kit-title">College <span>Placement Kit</span></h1>
        <p>{total} resources across {categories.length} categories, from your first line of code to your first offer.</p>
        <label className={styles.search}>
          <span className={styles.srOnly}>Search resources</span>
          <span className={styles.searchIcon} aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search SQL, resumes, mock interviews…" />
        </label>
      </div>
      <div className={styles.heroArt} aria-hidden="true">
        <span className={styles.artCode}>&lt;/&gt;</span>
        <span className={styles.artNote}>≡</span>
        <span className={styles.artSpark}>✦</span>
      </div>
    </section>

    <div className={styles.directory}>
      <nav className={styles.sidebar} aria-label="Resource categories">
        <h2>Categories</h2>
        <button type="button" aria-pressed={!selectedCategory} onClick={() => setSelectedCategory("")}>
          <span className={styles.categoryIcon} aria-hidden="true">▦</span>
          All resources
          <span className={styles.sidebarCount}>{total}</span>
        </button>
        {groups.map(({ category, label, icon, resources }) => (
          <button key={category} type="button" aria-pressed={selectedCategory === category}
            onClick={() => setSelectedCategory(category)}>
            <span className={styles.categoryIcon} aria-hidden="true">{icon}</span>
            <span>{label}</span>
            <span className={styles.sidebarCount}>{resources.length}</span>
          </button>
        ))}
      </nav>

      <div className={styles.results}>
        <label className={styles.mobileFilter}>Category
          <select value={selectedCategory} onChange={(event) => setSelectedCategory(event.target.value)}>
            <option value="">All categories</option>
            {groups.map(({ category, label }) => <option key={category} value={category}>{label}</option>)}
          </select>
        </label>
        <div className={styles.resultsBar}>
          <p className={styles.count} role="status">{count} of {total} resources</p>
          {(query || selectedCategory) && <button className={styles.clear} type="button" onClick={clearFilters}>Clear filters</button>}
        </div>
        {count === 0 && <div className={styles.empty}>
          <h2>No matching resources</h2>
          <p>Try a different keyword or select another category.</p>
        </div>}
        {matches.map(({ category, icon, resources }) => <section key={category} className={styles.category} aria-label={category}>
          <h2><span className={styles.categoryIcon} aria-hidden="true">{icon}</span>{category}</h2>
          <ul className={styles.grid}>
            {resources.map(({ name, url, description }) => <li key={url}>
              <a className={styles.resource} href={url} target="_blank" rel="noopener noreferrer">
                <div className={styles.cardMeta}>
                  <span className={styles.categoryIcon} aria-hidden="true">{icon}</span>
                  <span className={styles.domain}>{new URL(url).hostname.replace(/^www\./, "")}</span>
                  <span className={styles.arrow} aria-hidden="true">↗</span>
                </div>
                <h3>{name}</h3>
                <p>{description}</p>
              </a>
            </li>)}
          </ul>
        </section>)}
      </div>
    </div>
  </>;
}
