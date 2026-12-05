import { SupportedLanguage } from '@/types/analysis';

export interface LanguageConfig {
  id: SupportedLanguage;
  label: string;
  shortLabel: string;
  extension: string;
  accentColor: string;
  starterCode: string;
}

export const SUPPORTED_LANGUAGES: LanguageConfig[] = [
  {
    id: 'c',
    label: 'C',
    shortLabel: 'C',
    extension: '.c',
    accentColor: '#3B82F6',
    starterCode: `#include <stdio.h>

int main() {
    int n = 5, sum = 0;
    for (int i = 1; i <= n; i++) {
        sum += i;
    }
    printf("Sum = %d\\n", sum);
    return 0;
}
`,
  },
  {
    id: 'cpp',
    label: 'C++',
    shortLabel: 'C++',
    extension: '.cpp',
    accentColor: '#8B5CF6',
    starterCode: `#include <iostream>
using namespace std;

int main() {
    int n = 5, sum = 0;
    for (int i = 1; i <= n; i++) {
        sum += i;
    }
    cout << "Sum = " << sum << endl;
    return 0;
}
`,
  },
  {
    id: 'python',
    label: 'Python',
    shortLabel: 'Py',
    extension: '.py',
    accentColor: '#10B981',
    starterCode: `n = 5
total = 0
for i in range(1, n + 1):
    total += i

print(f"Sum = {total}")
`,
  },
  {
    id: 'java',
    label: 'Java',
    shortLabel: 'Java',
    extension: '.java',
    accentColor: '#F59E0B',
    starterCode: `public class Main {
    public static void main(String[] args) {
        int n = 5, sum = 0;
        for (int i = 1; i <= n; i++) {
            sum += i;
        }
        System.out.println("Sum = " + sum);
    }
}
`,
  },
];

export const QUICK_CODE_SYMBOLS = [
  '{',
  '}',
  '(',
  ')',
  ';',
  '"',
  "'",
  '[',
  ']',
  '=',
  '<',
  '>',
  '\\n',
];
