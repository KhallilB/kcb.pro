import { published } from '../domain/catalog'
import type { Catalog } from '../domain/types'
import { projects } from './projects'
import { studies } from './studies'

// Every entry, hidden ones included; the build validates this.
export const catalog: Catalog = { projects, studies }

// Listed content is available to the site.
export const content: Catalog = published(catalog)

export const profile = {
  name: 'Khallil Bailey',
  role: 'Frontend engineer',
  headline: 'Frontend engineer who makes complicated products simple.',
  bio: [
    'I grew up in Jamaica, studied computer science in Connecticut and California, and now live in Los Angeles. I’ve spent more than five years building product interfaces, much of it as one of the first engineers at a startup, where the frontend is whatever you make it.',
    'My favorite part of the job is watching something confusing finally click for people: fewer steps, clearer choices, less second-guessing. Simple doesn’t have to mean plain, though.',
    'Outside work I build things to learn the parts of engineering my job doesn’t cover. Right now that’s Waveboard, a local board for coordinating work across Git branches, and kbui, the design system my projects share.',
    'I lean on AI for the grunt work: scaffolding tests, making the same edit in a dozen places, getting a rough first draft down. The parts I actually care about, like how it all fits together, the fiddly interface code and how it looks, I do myself.',
    'Off the clock, I’m usually reading, playing basketball or video games, or out in the garden.',
  ],
  email: 'hi@kcb.pro',
  linkedin: 'https://www.linkedin.com/in/khallilbailey',
  github: 'https://github.com/KhallilB',
  resume: '/khallil-bailey-resume.pdf',
  // Newest first: what the company does, then my part. The résumé has the rest.
  experience: [
    {
      company: 'Databricks',
      title: 'Member of Technical Staff',
      years: '2026–now',
      about: 'A platform where companies keep their data and build AI on it.',
      summary:
        'I build user-facing features, from the product spec through to release.',
    },
    {
      company: 'Panther',
      title: 'Senior Software Engineer',
      years: '2025–2026',
      about:
        'A security platform that helps teams spot and stop attacks across their cloud and apps.',
      summary:
        'I built the interface for Panther’s AI features and automated the testing of its AI agents.',
    },
    {
      company: 'Datable',
      title: 'Founding Senior Software Engineer',
      years: '2024–2025',
      about:
        'A startup that lets companies clean up their monitoring data before paying to store it.',
      summary:
        'As a founding engineer, I built the frontend from scratch and some of the APIs behind it.',
    },
    {
      company: 'Presidio Identity',
      title: 'Founding Frontend Engineer',
      years: '2020–2023',
      about:
        'A startup that helped banks check who their customers are and stop fraud.',
      summary:
        'As the first engineering hire, I built the web and mobile apps and the tools we shipped them with.',
    },
  ],
}
