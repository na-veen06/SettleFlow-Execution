export async function readPassword(
  prompt = "Agent keystore password: ",
): Promise<string> {
  const input = process.stdin;
  const output = process.stdout;

  if (!input.isTTY || !output.isTTY) {
    throw new Error(
      "An interactive terminal is required to unlock the agent",
    );
  }

  return new Promise<string>((resolve, reject) => {
    let password = "";

    const previousRawMode = input.isRaw;

    function cleanup() {
      input.removeListener("data", onData);
      input.setRawMode(previousRawMode);
      input.pause();
      output.write("\n");
    }

    function onData(chunk: Buffer) {
      for (const character of chunk.toString("utf8")) {
        if (character === "\u0003") {
          password = "";
          cleanup();
          reject(new Error("Agent unlock cancelled"));
          return;
        }

        if (
          character === "\r" ||
          character === "\n"
        ) {
          const result = password;
          password = "";

          cleanup();

          resolve(result);
          return;
        }

        if (
          character === "\u007f" ||
          character === "\b"
        ) {
          password = password.slice(0, -1);
          continue;
        }

        if (character >= " " && character !== "\u007f") {
          password += character;
        }
      }
    }

    output.write(prompt);

    input.setRawMode(true);
    input.on("data", onData);
    input.resume();
  });
}
