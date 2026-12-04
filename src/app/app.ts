import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { UserNamePickerComponent } from './core/user/user-name-picker';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, UserNamePickerComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
