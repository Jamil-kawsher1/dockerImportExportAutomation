const { execSync } = require("child_process");
const readline = require("readline");
const fs = require("fs");

// Make backup folder if it doesn't exist
if (!fs.existsSync("backup")) {
  fs.mkdirSync("backup");
}

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

console.log("=== Docker Container Backup Script ===\n");

// 1. Show all containers
const containers = execSync(
  'docker ps -a --format "table {{.ID}}\t{{.Names}}\t{{.Image}}\t{{.Status}}"',
  { encoding: "utf-8" }
);
console.log("Available Containers:\n");
console.log(containers);

// Ask for container name or ID
rl.question(
  "\nEnter the container NAME or ID you want to back up: ",
  (containerName) => {
    try {
      const inspectOutput = execSync(`docker inspect ${containerName}`, {
        encoding: "utf-8",
      });
      const details = JSON.parse(inspectOutput)[0];
      console.log("\n=== Container Details ===\n");
      console.log(JSON.stringify(details, null, 4));

      // Ask for image backup
      rl.question(
        "\nDo you want to back up the container's IMAGE? (yes/no): ",
        (backupImage) => {
          let imageFile = null;
          if (
            backupImage.toLowerCase() === "yes" ||
            backupImage.toLowerCase() === "y"
          ) {
            const imageName = details.Config.Image.replace(/[:/]/g, "_"); // safe filename
            imageFile = `backup/${containerName}-image.tar`;
            console.log(`\nBacking up image to ${imageFile} ...`);
            execSync(`docker save -o ${imageFile} ${details.Config.Image}`);
            console.log("✅ Image backup completed.");
          }

          // Ask for volume backup
          rl.question(
            "\nDo you want to back up container DATA (volumes)? (yes/no): ",
            (backupData) => {
              let dataFile = null;
              if (
                backupData.toLowerCase() === "yes" ||
                backupData.toLowerCase() === "y"
              ) {
                dataFile = `backup/${containerName}-data.tar`;
                console.log(`\nBacking up data to ${dataFile} ...`);
                execSync(
                  `docker run --rm --volumes-from ${containerName} -v ${process.cwd()}/backup:/backup alpine tar cvf /backup/${containerName}-data.tar /var/lib/mysql`
                );
                console.log("✅ Data backup completed.");
              }

              // === Restore instructions ===
              console.log("\n=== Restore Instructions ===\n");

              if (imageFile) {
                console.log(
                  `1. Restore image:\n   docker load -i ${imageFile}`
                );
              }

              if (dataFile) {
                console.log(
                  `\n2. Restore data:\n   docker run --rm --volumes-from <new-container> -v $(pwd):/backup alpine tar xvf /backup/${containerName}-data.tar`
                );
              }

              console.log(
                "\n⚠️ Make sure the new container uses the same volume paths as the old one."
              );
              rl.close();
            }
          );
        }
      );
    } catch (err) {
      console.error(
        "❌ Error: Could not inspect container. Make sure it exists."
      );
      rl.close();
    }
  }
);
