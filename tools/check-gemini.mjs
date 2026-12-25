
const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL;

console.log('====================================');
console.log(' KANET Gemini API Diagnostic');
console.log('====================================');

console.log('API key length:', key?.length ?? 0);
console.log('Current model:', model);

if (!key || key === 'YOUR_API_KEY') {
  console.error('Invalid API key configuration.');
  process.exit(1);
}

try {
  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models',
    {
      headers: {
        'x-goog-api-key': key
      },
      signal: AbortSignal.timeout(20000)
    }
  );

  const data = await response.json();

  console.log('HTTP Status:', response.status);

  if (!response.ok) {
    console.error(
      'Error:',
      data.error?.message ?? 'Unknown error'
    );

    console.error(
      'Status:',
      data.error?.status ?? 'Unknown'
    );

    process.exit(1);
  }

  console.log('');
  console.log('API key validation: SUCCESS');
  console.log('');
  console.log('Available models:');
  console.log('------------------------------------');

  const models = (data.models ?? []).filter(
    item =>
      item.supportedGenerationMethods?.includes(
        'generateContent'
      )
  );

  for (const item of models) {
    console.log(
      item.name.replace(/^models\//, '')
    );
  }

  console.log('------------------------------------');
  console.log('Total models:', models.length);

  const modelExists = models.some(
    item =>
      item.name.replace(/^models\//, '') === model
  );

  console.log(
    'Current model validation:',
    modelExists ? 'SUCCESS' : 'FAILED'
  );

  if (data.nextPageToken) {
    console.log('Additional models may be available.');
  }

} catch (error) {
  console.error('Connection error:', error.message);
  process.exitCode = 1;
}
