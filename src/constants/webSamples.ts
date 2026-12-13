import { SupportedLanguage } from '@/types/analysis';

export interface SampleProgram {
  id: string;
  title: string;
  language: SupportedLanguage;
  stdin: string;
  code: string;
}

export const WEB_SAMPLE_PROGRAMS: SampleProgram[] = [
  {
    id: 'c-struct-student',
    title: 'Student Struct & Display (C)',
    language: 'c',
    stdin: '101 Rahul 92.5',
    code: `#include <stdio.h>

struct Student {
    int rollno;
    char name[20];
    float marks;
};

void display(struct Student s) {
    printf("\\nStudent Details:\\n");
    printf("Roll Number: %d\\n", s.rollno);
    printf("Name: %s\\n", s.name);
    printf("Marks: %.2f\\n", s.marks);
}

int main() {
    struct Student s;
    printf("Enter Roll Number, Name, Marks: ");
    scanf("%d %s %f", &s.rollno, s.name, &s.marks);
    display(s);
    return 0;
}
`,
  },
  {
    id: 'cpp-bubble-sort',
    title: 'Bubble Sort (C++)',
    language: 'cpp',
    stdin: '',
    code: `#include <iostream>
using namespace std;

int main() {
    int arr[] = {5, 1, 4, 2, 8};
    int n = 5;

    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j + 1]) {
                int temp = arr[j];
                arr[j] = arr[j + 1];
                arr[j + 1] = temp;
            }
        }
    }

    cout << "Sorted: ";
    for (int i = 0; i < n; i++) {
        cout << arr[i] << " ";
    }
    cout << endl;
    return 0;
}
`,
  },
  {
    id: 'py-fibonacci',
    title: 'Fibonacci Recursion (Python)',
    language: 'python',
    stdin: '',
    code: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

terms = 6
for i in range(terms):
    print(fib(i), end=" ")
print()
`,
  },
  {
    id: 'java-prime',
    title: 'Prime Number Check (Java)',
    language: 'java',
    stdin: '17',
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        boolean isPrime = n > 1;

        for (int i = 2; i * i <= n; i++) {
            if (n % i == 0) {
                isPrime = false;
                break;
            }
        }

        System.out.println(n + (isPrime ? " is Prime" : " is Not Prime"));
    }
}
`,
  },
];
