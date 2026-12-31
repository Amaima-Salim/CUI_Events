// Capture the actual plain text output with Chromium. Never render a passing result on failure.
const {spawnSync}=require("node:child_process");
const {chromium}=require("playwright");
const {writeFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {pathToFileURL}=require("node:url");
const result=spawnSync("npm test -- --runInBand 2>&1",{shell:true,encoding:"utf8",env:{...process.env,NO_COLOR:"1"}});
process.stdout.write(result.stdout);
if(result.status!==0) process.exit(1);
const file=resolve("../evidence/tests.txt");
writeFileSync(file,result.stdout);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
  try {
    const page=await browser.newPage({viewport:{width:980,height:340},deviceScaleFactor:1.5});
    await page.goto(pathToFileURL(file).href);
    await page.screenshot({path:"../evidence/tests.png",fullPage:true});
  } finally { await browser.close() }
})();
