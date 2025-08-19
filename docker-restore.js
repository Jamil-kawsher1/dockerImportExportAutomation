const { execSync } = require("child_process");
const readline = require("readline");
const fs = require("fs");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

// Make sure backup folder exists
if (!fs.existsSync("backup")) {
    console.error("❌ Backup folder not found! Place your .tar files inside 'backup/'");
    process.exit(1);
}

function ask(question) {
    return new Promise(resolve => rl.question(question, resolve));
}

(async () => {
    console.log("=== Docker Restore Script ===\n");

    // Step 1: Ask for image backup
    const imageFile = await ask("Enter IMAGE backup file path (e.g., backup/mysql-image.tar): ");
    if (!fs.existsSync(imageFile)) {
        console.error("❌ Image file not found!");
        rl.close();
        process.exit(1);
    }

    console.log(`\nLoading image from ${imageFile} ...`);
    execSync(`docker load -i ${imageFile}`, { stdio: "inherit" });
    console.log("✅ Image loaded.");

    // Step 2: Ask for container name
    const containerName = await ask("Enter new CONTAINER name to create: ");

    // Step 3: Ask for data backup
    const dataFile = await ask("Enter DATA backup file path (or leave empty if none): ");

    let runCommandStr = `docker run -d --name ${containerName}`;

    if (dataFile) {
        if (!fs.existsSync(dataFile)) {
            console.error("❌ Data backup file not found!");
            rl.close();
            process.exit(1);
        }

        // Create a named volume for the container
        const volumeName = `${containerName}-vol`;
        console.log(`\nCreating volume ${volumeName} ...`);
        execSync(`docker volume create ${volumeName}`, { stdio: "inherit" });

        console.log(`Restoring data into volume ${volumeName} ...`);
        execSync(`docker run --rm -v ${volumeName}:/volume -v ${process.cwd()}/backup:/backup alpine sh -c "cd /volume && tar xvf /backup/${dataFile.split("/").pop()}"`, { stdio: "inherit" });

        // Attach volume to new container
        runCommandStr += ` -v ${volumeName}:/var/lib/mysql`; // adjust destination if needed
    }

    // Step 4: Ask for port mapping (optional)
    const portMapping = await ask("Enter PORT mapping for container (e.g., 3307:3306) or leave empty: ");
    if (portMapping) runCommandStr += ` -p ${portMapping}`;

    // Step 5: Ask for image to run (auto-detect from tar filename if possible)
    const imageName = imageFile.split("/").pop().replace("-image.tar", "").replace(/_/g, ":"); // crude guess
    runCommandStr += ` ${imageName}`;

    console.log(`\nRunning container: ${runCommandStr}`);
    execSync(runCommandStr, { stdio: "inherit" });

    console.log("\n✅ Container restored and running!");
    rl.close();
})();
