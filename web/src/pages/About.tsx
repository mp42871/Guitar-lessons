const CREDITS = [
  ['Guitar sounds', 'FluidR3 GM by Frank Wen, prepared by Benjamin Gleitzman (midi-js-soundfonts)', 'Creative Commons Attribution 3.0'],
  ['Headings', 'Bricolage Grotesque by Mathieu Triay', 'SIL Open Font License 1.1'],
  ['Text', 'Barlow by Jeremy Tribby', 'SIL Open Font License 1.1'],
  ['3D drawing', 'three.js', 'MIT License'],
  ['Screens', 'React and React Router', 'MIT License'],
  ['Server', 'FastAPI and Uvicorn', 'MIT and BSD 3-Clause Licenses'],
];

export const About = () => (
  <div className="page narrow">
    <h1>About</h1>
    <p className="lead">Guitar Lessons is a home-made app. It's built with work that other people share for free.</p>
    <dl className="credits">
      {CREDITS.map(([what, who, license]) => (
        <div key={what}>
          <dt>{what}</dt>
          <dd>
            {who}
            <small className="soft">{license}</small>
          </dd>
        </div>
      ))}
    </dl>
    <p className="soft">Clips of real players come from YouTube and belong to the people who made them.</p>
  </div>
);
