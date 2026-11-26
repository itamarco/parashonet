"use client";

import Image from "next/image";
import { useState } from "react";
import photo from "@/assets/inon.png";
import sketch from "@/assets/inon-sketch.png";
import { MEMORIAL_ID } from "@/components/ui";

/** Page footer in memory of Inon Cohen. Tapping the picture swaps the sketch for the photo. */
export function Memorial() {
  const [showPhoto, setShowPhoto] = useState(false);

  return (
    <footer id={MEMORIAL_ID} className="memorial" aria-labelledby="memorial-title">
      <div className="memorial__card">
        <button
          type="button"
          className="memorial__frame pop"
          onClick={() => setShowPhoto((v) => !v)}
          aria-pressed={showPhoto}
          aria-label={showPhoto ? "הצגת הציור של ינון" : "הצגת התמונה של ינון"}
        >
          <Image
            src={showPhoto ? photo : sketch}
            alt="ינון כהן עם ילדים על כורסה"
            className="memorial__img"
            sizes="(min-width: 768px) 320px, 80vw"
            placeholder="blur"
          />
        </button>

        <div className="memorial__text">
          <h2 id="memorial-title" className="memorial__title">
            לזכרו של{" "}
            <a href="https://inoncohen.co.il/" target="_blank" rel="noopener noreferrer">
              ינון כהן
            </a>
          </h2>
          <p>ינון היה בחור עם לב גדול וטוב, עם אהבה לילדים ויכולת טבעית ומיוחדת להתחבר אליהם.</p>
          <p>בשבתות, בזמן התפילה, ינון אהב לשבת מחוץ לבית הכנסת, לקרוא עלוני שבת ולבלות במחיצת הילדים.</p>
          <p>האתר הזה מוקדש לזכרו באהבה ובגעגוע.</p>
          <p>הלוואי שדרך הסיפורים הללו, משהו מהטוב שהיה בו ימשיך לעבור הלאה, מסיפור לסיפור ומלב אל לב.</p>
          <p className="memorial__blessing">יהי זכרו ברוך.</p>
        </div>
      </div>
    </footer>
  );
}
