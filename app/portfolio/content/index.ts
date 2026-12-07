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
    'I grew up in Jamaica, studied computer science in Connecticut and California, and now call Los Angeles home. I’ve spent more than five years building products across the stack, much of that time as one of the first engineers at early-stage startups. I work well with rough ideas. I like figuring out, with the rest of the team, what problem we’re trying to solve and how to build something that helps.',
    'I love watching people use something I’ve built and hearing what they think. Their feedback helps me see what’s working and where I can make things easier. That’s a big part of why I care about accessibility and the little things that make a product feel easy to use. I like giving it some personality along the way, too.',
    'I build side projects when something new in tech catches my interest and I want to understand how it works. Right now I’m working on Waveboard, a task  board I run on my computer to keep track of work across projects. I’m also building kbui, the design system I use across my projects.',
    'I use AI to help with research, kick ideas around, and get tests started. It’s especially handy when I’m still getting my head around a problem and want to explore a few approaches before I start coding. I like figuring out how the pieces fit together myself and working on the small details until a workflow feels right.',
    'When I’m away from the keyboard, I’m usually reading, playing basketball or video games, or out in the garden.',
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
