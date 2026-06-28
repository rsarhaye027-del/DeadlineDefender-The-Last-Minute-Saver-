export async function exportTrackerToSheets(
  accessToken: string,
  tasks: any[],
  habits: any[]
) {
  try {
    // 1. Create a new Spreadsheet
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `Life Saver Backup - ${new Date().toLocaleDateString()}`
        },
        sheets: [
          { properties: { title: 'Tasks' } },
          { properties: { title: 'Habits' } }
        ]
      })
    });
    
    if (!createRes.ok) {
      const errBody = await createRes.json().catch(() => ({}));
      const msg = errBody?.error?.message || createRes.statusText;
      throw new Error(`Failed to create spreadsheet: ${msg} (Status ${createRes.status})`);
    }
    const spreadsheet = await createRes.json();
    const spreadsheetId = spreadsheet.spreadsheetId;

    // 2. Prepare Data for Tasks
    const tasksHeader = ['Title', 'Description', 'Category', 'Deadline', 'Status', 'Risk Level', 'Time Required'];
    const tasksRows = tasks.map(t => [
      t.title,
      t.description || '',
      t.category,
      t.deadline,
      t.completed ? 'Completed' : 'Pending',
      t.riskLevel || 'safe',
      t.timeRequired || 0
    ]);
    
    // Prepare Data for Habits
    const habitsHeader = ['Title', 'Frequency', 'Streak', 'Completed Dates'];
    const habitsRows = habits.map(h => [
      h.title,
      h.frequency,
      h.streak,
      h.completedDates.join(', ')
    ]);

    // 3. Update Sheets with Values
    const updateRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: 'Tasks!A1',
            values: [tasksHeader, ...tasksRows]
          },
          {
            range: 'Habits!A1',
            values: [habitsHeader, ...habitsRows]
          }
        ]
      })
    });

    if (!updateRes.ok) {
      const errBody = await updateRes.json().catch(() => ({}));
      const msg = errBody?.error?.message || updateRes.statusText;
      throw new Error(`Failed to update spreadsheet data: ${msg} (Status ${updateRes.status})`);
    }

    return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
  } catch (error) {
    console.error('Error exporting to sheets:', error);
    throw error;
  }
}
