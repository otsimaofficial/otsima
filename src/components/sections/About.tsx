import {
  FaGithub,
  FaTelegram,
  FaLinkedin,
  FaDiscord,
  FaChevronDown,
  FaChevronUp,
} from "react-icons/fa";
import { FaXTwitter, FaMedium } from "react-icons/fa6";
import { Link } from "react-router-dom";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useState } from "react";

const About = () => {
  const [isExpanded, setIsExpanded] = useState(false);

  useGSAP(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: ".about-section",
        start: "top 80%",
        end: "bottom 20%",
        toggleActions: "play none none reverse",
      },
    });

    tl.from(".about-img", {
      opacity: 0,
      x: -100,
      duration: 1,
      ease: "power2.out",
    })
      .from(".about-text", { opacity: 0, x: 50, duration: 1 }, "-=0.7")
      .from(
        ".about-social > *",
        { opacity: 0, y: 20, stagger: 0.2, duration: 0.5 },
        "-=0.5"
      );
  }, []);

  return (
    <section className="about-section bg-tetiary my-5 md:my-10 md:mx-[5vw] xl:mx-30 p-4 md:p-8 xl:p-14">
      <div className="md:grid md:grid-cols-[minmax(0,32%)_1fr] md:gap-[5vw] 2xl:gap-40">
        <img
          src="/home/about.png"
          alt="Emmanuel Otsima Ogbu"
          className="about-img hidden md:block w-full max-w-85 h-auto self-end"
        />
        <div className="about-text flex flex-col justify-between gap-3 md:gap-4 text-sm leading-relaxed md:text-[19px] md:leading-7 xl:text-xl">
          <h2 className="text-primary text-3xl font-bold ">About Me</h2>
          <p className="text-secondary">
            Hello, I’m <strong>Emmanuel Otsima Ogbu</strong>, a multidisciplinary
            engineer building at the intersection of{" "}
            <strong>Health, Finance, and Technology.</strong>
          </p>
          <div id="about-details" className={isExpanded ? "contents" : "hidden md:contents"}>
            <p className="text-secondary">
              I hold a B.Eng. in Biomedical Engineering from the University of
              Ilorin and am currently pursuing an MSc in Financial Engineering
              at WorldQuant University.
            </p>
            <p className="text-secondary">
              My work philosophy is rooted in the belief that human potential
              is limitless and that our greatest limitation is often the
              boundary of our own imagination.
            </p>
            <p className="text-secondary">
              Driven by curiosity and a commitment to growth, I seek
              opportunities to learn, collaborate, and contribute to meaningful
              projects that solve real-world problems and advance humanity.
            </p>
          </div>
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls="about-details"
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex gap-3 items-center text-primary md:hidden"
          >
            {isExpanded ? "See Less" : "See More"}
            {isExpanded ? <FaChevronUp /> : <FaChevronDown />}
          </button>
          <div className="about-social hidden md:flex gap-8">
            <Link
              to="https://www.linkedin.com/in/otsimaofficial/"
              target="_blank"
            >
              <FaLinkedin className="text-primary size-6" />
            </Link>
            <Link
              to="https://discordapp.com/users/1130232660883681280"
              target="_blank"
            >
              <FaDiscord className="text-primary size-6" />
            </Link>
            <Link to="https://x.com/Otsimaofficial" target="_blank">
              <FaXTwitter className="text-primary  size-6" />
            </Link>
            <Link to="https://github.com/otsimaofficial" target="_blank">
              <FaGithub className="text-primary size-6" />
            </Link>
            <Link to="https://t.me/otsimaofficial" target="_blank">
              <FaTelegram className="text-primary  size-6" />
            </Link>
            <Link to="https://otsimaofficial.medium.com/" target="_blank">
              <FaMedium className="text-primary  size-6" />
            </Link>
          </div>
        </div>
      </div>
      <div className="about-social flex justify-center gap-8 mt-8 md:hidden">
        <Link to="https://www.linkedin.com/in/otsimaofficial/" target="_blank">
          <FaLinkedin className="text-primary size-6" />
        </Link>
        <Link
          to="https://discordapp.com/users/1130232660883681280"
          target="_blank"
        >
          <FaDiscord className="text-primary size-6" />
        </Link>
        <Link to="https://x.com/Otsimaofficial" target="_blank">
          <FaXTwitter className="text-primary  size-6" />
        </Link>
        <Link to="https://github.com/otsimaofficial" target="_blank">
          <FaGithub className="text-primary size-6" />
        </Link>
        <Link to="https://t.me/otsimaofficial" target="_blank">
          <FaTelegram className="text-primary  size-6" />
        </Link>
        <Link to="https://otsimaofficial.medium.com/" target="_blank">
          <FaMedium className="text-primary  size-6" />
        </Link>
      </div>
    </section>
  );
};
export default About;
