declare module "ua-parser-js" {
  type Part = { name?: string; version?: string };
  type Result = { browser: Part; os: Part; device: { type?: string; vendor?: string; model?: string } };
  class UAParser {
    constructor(ua?: string);
    getResult(): Result;
  }
  export default UAParser;
}
