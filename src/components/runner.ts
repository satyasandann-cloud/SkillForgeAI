import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";
self.onmessage = async ({ data }) => {
  try {
    const vm = await getQuickJS();
    const values = data.inputs.map((input: unknown) => {
      const result = vm.evalCode(
        '"use strict";\n' +
          data.code +
          "\n;JSON.stringify(solve(" +
          JSON.stringify(input) +
          "))",
        {
          memoryLimitBytes: 8 * 1024 * 1024,
          shouldInterrupt: shouldInterruptAfterDeadline(Date.now() + 400),
        },
      );
      return typeof result === "string" ? result.slice(0, 150) : "undefined";
    });
    self.postMessage({ values });
  } catch (e) {
    self.postMessage({
      error: String((e as Error)?.message || "Execution failed").slice(0, 250),
    });
  }
};
