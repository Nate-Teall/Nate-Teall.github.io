// Contract between the page shell and the 2D / 3D scenes.
// The shell owns the Session and calls render() whenever the displayed step
// changes. Scenes only draw; they never run GJK.
export {};
